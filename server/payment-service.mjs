import { randomUUID } from "node:crypto";
import { orderMessage, queueEmail } from "./email.mjs";

const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};
// Only one unfinished payment may reserve a customer's checkout at a time.
const active = "state IN ('initializing','pending')";
export const validReference = (reference) =>
  typeof reference === "string" && /^feasts-[a-f0-9-]{36}$/.test(reference);

// Serialize reservations for a customer in PostgreSQL as well as SQLite.
export async function lockCustomer(tx, userId) {
  await tx.get(
    "SELECT id FROM users WHERE id=?" +
      (tx.kind === "postgresql" ? " FOR UPDATE" : ""),
    userId,
  );
}
// Find the current reservation without exposing another customer's payment.
export const activePayment = (db, userId) =>
  db.get("SELECT * FROM payment_intents WHERE user_id=? AND " + active, userId);

export function createPaymentService({
  db,
  paystack,
  makeOrder,
  mailer,
  outbox,
}) {
  // Look up the stored payment intent by its unique gateway reference.
  const read = (ref) =>
    db.get("SELECT * FROM payment_intents WHERE reference=?", ref);
  // Convert database state into the recovery response expected by the customer app.
  async function result(row) {
    if (!row) return null;
    const snapshot = JSON.parse(row.data);
    // Include an order receipt only when the payment was successfully committed.
    const orderRow =
      row.state === "successful" &&
      (await db.get("SELECT data FROM orders WHERE id=?", snapshot.id));
    return {
      reference: row.reference,
      requestId: snapshot.requestId,
      status: row.state === "initializing" ? "pending" : row.state,
      total: snapshot.total,
      ...(row.authorization_url && row.state !== "failed"
        ? { authorizationUrl: row.authorization_url }
        : {}),
      ...(orderRow ? { order: JSON.parse(orderRow.data) } : {}),
    };
  }
  function requireGateway() {
    if (!paystack) fail(503, "Card payments are not configured.");
  }
  async function initialize(user, body, requestId) {
    requireGateway();
    // Save a frozen, server-priced snapshot before contacting the payment gateway.
    const existing = await db.get(
      "SELECT * FROM payment_intents WHERE user_id=? AND request_id=?",
      user.id,
      requestId,
    );
    // Reuse completed or already initialized attempts instead of opening another checkout.
    if (
      existing?.state === "successful" ||
      existing?.state === "failed" ||
      existing?.authorization_url
    )
      return result(existing);
    // Recover the existing snapshot before pricing a new basket.
    const current = await activePayment(db, user.id);
    const order = current
      ? JSON.parse(current.data)
      : await makeOrder(user, body, requestId);
    const reference = "feasts-" + randomUUID();
    order.payment = {
      mode: "paystack-" + paystack.mode,
      status: "Awaiting payment",
      reference,
    };
    // Acquire the customer lock and recheck outstanding requests inside one transaction.
    const reservation = await db.transaction(async (tx) => {
      await lockCustomer(tx, user.id);
      const already = await tx.get(
        "SELECT data FROM orders WHERE user_id=? AND " +
          tx.orderRequestExpression +
          "=?",
        user.id,
        requestId,
      );
      // Handle an order that was committed while the request was waiting for the lock.
      if (already) {
        const saved = JSON.parse(already.data);
        if (!saved.payment.mode.startsWith("paystack-"))
          fail(
            409,
            "This checkout was already submitted. Return to your orders.",
          );
        return { saved };
      }
      const row = await activePayment(tx, user.id);
      if (row) {
        // Only the original reference may be retried if initialization was interrupted.
        const retry =
          !row.authorization_url &&
          (row.state === "pending" || Date.now() - Number(row.created) > 30000);
        if (retry)
          await tx.run(
            "UPDATE payment_intents SET state='initializing', created=? WHERE reference=?",
            Date.now(),
            row.reference,
          );
        return { row, start: retry };
      }
      // Prevent the same request ID from creating another reservation.
      const same = await tx.get(
        "SELECT * FROM payment_intents WHERE user_id=? AND request_id=?",
        user.id,
        requestId,
      );
      if (same) return { row: same, start: false };
      // Return the existing reference if another request resolved the active payment.
      if (current)
        return {
          row: await tx.get(
            "SELECT * FROM payment_intents WHERE reference=?",
            current.reference,
          ),
          start: false,
        };
      // Persist the checkout before any external request can charge the customer.
      await tx.run(
        "INSERT INTO payment_intents(reference,user_id,request_id,data,state,created) VALUES(?,?,?,?,?,?)",
        reference,
        user.id,
        requestId,
        JSON.stringify(order),
        "initializing",
        Date.now(),
      );
      return {
        row: { reference, data: JSON.stringify(order), state: "initializing" },
        start: true,
      };
    });
    // Return the existing receipt if an earlier request completed the order.
    if (reservation.saved)
      return {
        reference: reservation.saved.payment.reference,
        requestId: reservation.saved.requestId,
        status: "successful",
        total: reservation.saved.total,
        order: reservation.saved,
      };
    const row = reservation.row;
    if (!reservation.start) return result(row);
    // Do not resume a payment using a different gateway environment.
    if (JSON.parse(row.data).payment.mode !== "paystack-" + paystack.mode)
      fail(
        409,
        "Payment mode has changed. Reconnect the original Paystack account.",
      );
    // On a network error the same reference remains recoverable, never a second charge.
    try {
      const url = await paystack.initialize(
        JSON.parse(row.data),
        row.reference,
      );
      await db.run(
        "UPDATE payment_intents SET authorization_url=?, state='pending' WHERE reference=? AND state IN ('initializing','pending')",
        url,
        row.reference,
      );
    } catch (error) {
      // Leave an interrupted initialization recoverable with the same reference.
      await db.run(
        "UPDATE payment_intents SET state='pending' WHERE reference=? AND state='initializing'",
        row.reference,
      );
      throw error;
    }
    return result(await read(row.reference));
  }
  // Verify the reference, ownership and gateway response before recording payment.
  async function verify(reference, userId) {
    if (!validReference(reference)) fail(400, "Invalid payment reference.");
    const row = await read(reference);
    if (!row || (userId && row.user_id !== userId))
      fail(404, "Payment not found.");
    // Return the existing receipt immediately for repeated successful callbacks.
    if (row.state === "successful") return result(row);
    requireGateway();
    const order = JSON.parse(row.data);
    if (order.payment.mode !== "paystack-" + paystack.mode)
      fail(
        409,
        "Payment mode has changed. Reconnect the original Paystack account to verify.",
      );
    const data = await paystack.verify(reference);
    // A redirect or webhook alone is never proof of a paid order.
    if (
      data.reference !== reference ||
      data.amount !== order.total ||
      data.currency !== "ZAR" ||
      data.domain !== paystack.mode ||
      data.customer?.email?.toLowerCase() !== order.customerEmail.toLowerCase()
    )
      fail(
        409,
        "Paystack payment details did not match the order. Contact the restaurant before retrying.",
      );
    // Mark only terminal unsuccessful transactions as failed; keep other attempts recoverable.
    if (data.status !== "success") {
      if (["failed", "abandoned", "reversed"].includes(data.status))
        await db.run(
          "UPDATE payment_intents SET state='failed' WHERE reference=? AND state!='successful'",
          reference,
        );
      return result(await read(reference));
    }
    // Accept card payments only and record the gateway's settlement timestamp.
    if (data.channel !== "card") fail(409, "Unexpected payment channel.");
    const time = Date.parse(data.paid_at || "");
    order.payment.status = paystack.mode === "test" ? "Paid (test)" : "Paid";
    order.payment.paidAt = Number.isFinite(time)
      ? new Date(time).toISOString()
      : new Date().toISOString();
    order.created = order.payment.paidAt;
    // Retain only masked card metadata, not card numbers or security codes.
    const last4 = data.authorization?.last4;
    if (typeof last4 === "string" && /^\d{4}$/.test(last4))
      order.payment.last4 = last4;
    if (typeof data.authorization?.brand === "string")
      order.payment.brand = data.authorization.brand.slice(0, 30);
    // Idempotent order and email commit: concurrent callback, webhook and retries cannot duplicate either.
    await db.transaction(async (tx) => {
      await lockCustomer(tx, row.user_id);
      const inserted = await tx.run(
        "INSERT INTO orders(id,user_id,created,data) VALUES(?,?,?,?) ON CONFLICT DO NOTHING",
        order.id,
        row.user_id,
        order.created,
        JSON.stringify(order),
      );
      // Queue the confirmation email only for a newly inserted order.
      if (inserted.changes)
        await queueEmail(
          tx,
          "order-" + order.id,
          orderMessage(order, mailer?.publicUrl),
        );
      else if (!(await tx.get("SELECT id FROM orders WHERE id=?", order.id)))
        fail(409, "An order conflict requires review.");
      // Mark the intent successful inside the same transaction as the order.
      await tx.run(
        "UPDATE payment_intents SET state='successful' WHERE reference=?",
        reference,
      );
    });
    outbox.flush();
    // Read the committed state so the response reflects the database.
    return result(await read(reference));
  }
  return {
    initialize,
    verify,
    pending: async (userId) => result(await activePayment(db, userId)),
    has: async (ref) => Boolean(validReference(ref) && (await read(ref))),
  };
}
