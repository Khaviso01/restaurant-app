import { randomUUID } from "node:crypto";
import { orderMessage, queueEmail } from "./email.mjs";

// Create HTTP-compatible errors for centralised API error handling.
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};

const active = "state IN ('initializing','pending')";

// Validate payment references before performing database or gateway operations.
export const validReference = (reference) =>
  typeof reference === "string" && /^feasts-[a-f0-9-]{36}$/.test(reference);

// Serialise customer payment reservations across PostgreSQL and SQLite.
export async function lockCustomer(tx, userId) {
  await tx.get(
    "SELECT id FROM users WHERE id=?" +
      (tx.kind === "postgresql" ? " FOR UPDATE" : ""),
    userId,
  );
}

// Retrieve an unresolved payment associated with the customer.
export const activePayment = (db, userId) =>
  db.get("SELECT * FROM payment_intents WHERE user_id=? AND " + active, userId);

// Centralise Paystack payment initialisation, verification, and order fulfilment.
export function createPaymentService({
  db,
  paystack,
  makeOrder,
  mailer,
  outbox,
}) {
  const read = (ref) =>
    db.get("SELECT * FROM payment_intents WHERE reference=?", ref);

  // Convert stored payment records into client-facing responses.
  async function result(row) {
    if (!row) return null;

    const snapshot = JSON.parse(row.data);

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

    // Reuse existing checkout records to prevent duplicate payment attempts.
    const existing = await db.get(
      "SELECT * FROM payment_intents WHERE user_id=? AND request_id=?",
      user.id,
      requestId,
    );

    if (
      existing?.state === "successful" ||
      existing?.state === "failed" ||
      existing?.authorization_url
    )
      return result(existing);

    // Preserve a server-priced order snapshot before contacting Paystack.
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

    // Reserve the payment atomically to prevent concurrent checkout conflicts.
    const reservation = await db.transaction(async (tx) => {
      await lockCustomer(tx, user.id);

      const already = await tx.get(
        "SELECT data FROM orders WHERE user_id=? AND " +
          tx.orderRequestExpression +
          "=?",
        user.id,
        requestId,
      );

      // Return an existing card order or reject an already completed alternative checkout.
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
        // Retry interrupted initialisation using the original payment reference.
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

      const same = await tx.get(
        "SELECT * FROM payment_intents WHERE user_id=? AND request_id=?",
        user.id,
        requestId,
      );

      if (same) return { row: same, start: false };

      if (current)
        return {
          row: await tx.get(
            "SELECT * FROM payment_intents WHERE reference=?",
            current.reference,
          ),
          start: false,
        };

      // Persist the payment intent before requesting a hosted checkout URL.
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

    // Return the completed order when the checkout has already succeeded.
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

    // Prevent payment initialisation under a different Paystack environment.
    if (JSON.parse(row.data).payment.mode !== "paystack-" + paystack.mode)
      fail(
        409,
        "Payment mode has changed. Reconnect the original Paystack account.",
      );

    // Preserve the original reference if a gateway or network failure occurs.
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
      await db.run(
        "UPDATE payment_intents SET state='pending' WHERE reference=? AND state='initializing'",
        row.reference,
      );

      throw error;
    }

    return result(await read(row.reference));
  }

  async function verify(reference, userId) {
    // Validate the payment reference and enforce customer ownership when supplied.
    if (!validReference(reference)) fail(400, "Invalid payment reference.");

    const row = await read(reference);

    if (!row || (userId && row.user_id !== userId))
      fail(404, "Payment not found.");

    if (row.state === "successful") return result(row);

    requireGateway();

    const order = JSON.parse(row.data);

    if (order.payment.mode !== "paystack-" + paystack.mode)
      fail(
        409,
        "Payment mode has changed. Reconnect the original Paystack account to verify.",
      );

    // Confirm payment directly with Paystack rather than trusting client redirects.
    const data = await paystack.verify(reference);

    // Match verified transaction details against the original order snapshot.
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

    // Record unsuccessful terminal payment states without creating an order.
    if (data.status !== "success") {
      if (["failed", "abandoned", "reversed"].includes(data.status))
        await db.run(
          "UPDATE payment_intents SET state='failed' WHERE reference=? AND state!='successful'",
          reference,
        );

      return result(await read(reference));
    }

    if (data.channel !== "card") fail(409, "Unexpected payment channel.");

    // Record the verified payment status and payment completion timestamp.
    const time = Date.parse(data.paid_at || "");

    order.payment.status = paystack.mode === "test" ? "Paid (test)" : "Paid";

    order.payment.paidAt = Number.isFinite(time)
      ? new Date(time).toISOString()
      : new Date().toISOString();

    order.created = order.payment.paidAt;

    // Retain limited card identification details without storing full card information.
    const last4 = data.authorization?.last4;

    if (typeof last4 === "string" && /^\d{4}$/.test(last4))
      order.payment.last4 = last4;

    if (typeof data.authorization?.brand === "string")
      order.payment.brand = data.authorization.brand.slice(0, 30);

    // Commit the verified order and confirmation email within the same transaction.
    await db.transaction(async (tx) => {
      await lockCustomer(tx, row.user_id);

      const inserted = await tx.run(
        "INSERT INTO orders(id,user_id,created,data) VALUES(?,?,?,?) ON CONFLICT DO NOTHING",
        order.id,
        row.user_id,
        order.created,
        JSON.stringify(order),
      );

      // Queue a receipt only when a new order is successfully created.
      if (inserted.changes)
        await queueEmail(
          tx,
          "order-" + order.id,
          orderMessage(order, mailer?.publicUrl),
        );
      else if (!(await tx.get("SELECT id FROM orders WHERE id=?", order.id)))
        fail(409, "An order conflict requires review.");

      // Mark the payment as successful after the order has been persisted.
      await tx.run(
        "UPDATE payment_intents SET state='successful' WHERE reference=?",
        reference,
      );
    });

    // Trigger confirmation email delivery and return the completed payment.
    outbox.flush();

    return result(await read(reference));
  }

  // Expose payment operations for customer endpoints, callbacks, and webhooks.
  return {
    initialize,
    verify,
    pending: async (userId) => result(await activePayment(db, userId)),
    has: async (ref) => Boolean(validReference(ref) && (await read(ref))),
  };
}