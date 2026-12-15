import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { createServer } from "./index.mjs";

// Verify secure password recovery, order confirmation emails, and cash collection.
test("secure recovery, receipts and cash collection", async () => {
  // Create an isolated temporary database for integration testing.
  const folder = mkdtempSync(join(tmpdir(), "feasts-auth-"));
  const dbPath = join(folder, "db.sqlite");
  const emails = [];

  const server = await createServer({
    testPayments: false,
    dbPath,
    adminCredentials: {
      email: "staff@example.test",
      password: "StrongStaff123!",
    },

    // Capture outgoing emails without contacting a real email provider.
    mailer: {
      publicUrl: "https://feasts.example.test",
      send: async (message, id) => emails.push({ ...message, id }),
    },
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  // Reusable API request helper with optional authentication.
  const call = async (path, method = "GET", body, token) => {
    const res = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api" + path,
      {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      },
    );

    return { status: res.status, data: await res.json() };
  };

  // Wait for asynchronous email delivery with a bounded retry period.
  const waitFor = async (predicate) => {
    for (let i = 0; i < 100; i++) {
      const result = predicate();
      if (result) return result;
      await new Promise((r) => setTimeout(r, 20));
    }

    assert.fail("Expected email was not delivered to the test transport");
  };

  const registration = {
    name: "Real",
    surname: "Customer",
    email: "meal@example.test",
    password: "Original123!",
    phone: "0711234567",
    address: "12 Main Street",
  };

  try {
    // Ensure legacy demonstration accounts cannot authenticate.
    assert.equal(
      (
        await call("/login", "POST", {
          email: "customer@feasts.test",
          password: "Feasts123!",
        })
      ).status,
      401,
    );

    // Verify that production catalogue and account responses exclude demo data.
    const catalog = (await call("/catalog")).data;
    assert.equal(catalog.demo, undefined);
    assert.equal(catalog.cards, undefined);

    const account = await call("/register", "POST", registration);
    assert.equal(account.status, 201);
    assert.equal(account.data.user.cardId, undefined);

    const session = account.data.token;
    const login = await call("/login", "POST", registration);

    // Return identical recovery responses to prevent account enumeration.
    const unknown = await call("/forgot-password", "POST", {
      email: "unknown@example.test",
    });

    const requested = await call("/forgot-password", "POST", {
      email: registration.email,
    });

    assert.deepEqual(unknown, requested);

    const reset = await waitFor(() =>
      emails.find((m) => m.subject === "Reset your password"),
    );

    // Extract and validate the password reset token from the captured email.
    const link = reset.text.match(/https:\/\/[^\s]+/)[0];
    const raw = new URL(link).searchParams.get("token");
    assert.match(raw, /^[0-9a-f]{64}$/);

    const db = new DatabaseSync(dbPath);
    const stored = db.prepare("SELECT * FROM password_resets").get();

    // Ensure reset tokens are hashed in storage and have an expiry timestamp.
    assert.equal(
      stored.token_hash,
      createHash("sha256").update(raw).digest("hex"),
    );

    assert.ok(!JSON.stringify(stored).includes(raw));
    assert.ok(stored.expires > Date.now());

    // Expired links must fail even when the token format is valid.
    db.prepare("UPDATE password_resets SET expires=0").run();
    db.close();

    assert.equal(
      (
        await call("/reset-password", "POST", {
          token: raw,
          password: "Updated123!",
        })
      ).status,
      400,
    );

    // Request a fresh recovery token and verify successful password replacement.
    await call("/forgot-password", "POST", { email: registration.email });

    const next = await waitFor(
      () => emails.filter((m) => m.subject === "Reset your password")[1],
    );

    const nextRaw = new URL(
      next.text.match(/https:\/\/[^\s]+/)[0],
    ).searchParams.get("token");

    assert.equal(
      (
        await call("/reset-password", "POST", {
          token: nextRaw,
          password: "Updated123!",
        })
      ).status,
      200,
    );

    // Prevent previously consumed recovery tokens from being reused.
    assert.equal(
      (
        await call("/reset-password", "POST", {
          token: nextRaw,
          password: "Another123!",
        })
      ).status,
      400,
    );

    // Password changes must invalidate all previously authenticated sessions.
    assert.equal(
      (await call("/profile", "GET", undefined, session)).status,
      401,
    );

    assert.equal(
      (await call("/profile", "GET", undefined, login.data.token)).status,
      401,
    );

    assert.equal((await call("/login", "POST", registration)).status, 401);

    const fresh = await call("/login", "POST", {
      email: registration.email,
      password: "Updated123!",
    });

    assert.equal(fresh.status, 200);

    // Confirm that customers receive a password change notification.
    await waitFor(() =>
      emails.find((m) => m.subject === "Your password was changed"),
    );

    const payload = {
      requestId: "receipt-1",
      address: registration.address,
      paymentMethod: "cash-on-delivery",
      lines: [
        { foodId: "burger", quantity: 1, selections: { side: ["fries"] } },
      ],
    };

    // Concurrent checkout submissions must not duplicate orders or receipts.
    const results = await Promise.all([
      call("/orders", "POST", payload, fresh.data.token),
      call("/orders", "POST", payload, fresh.data.token),
    ]);

    assert.deepEqual(results.map((r) => r.status).sort(), [200, 201]);

    const order = results[0].data;
    assert.equal(order.payment.status, "Due on delivery");

    const receipt = await waitFor(() =>
      emails.find((m) => m.subject.startsWith("Order confirmed")),
    );

    // Validate the receipt recipient, formatted total, and payment method.
    assert.deepEqual(receipt.to, [registration.email]);
    assert.ok(receipt.text.includes("R114.00"));
    assert.ok(receipt.text.includes("Cash on delivery"));

    assert.equal(
      emails.filter((m) => m.subject.startsWith("Order confirmed")).length,
      1,
    );

    const staff = await call("/login", "POST", {
      email: "staff@example.test",
      password: "StrongStaff123!",
    });

    const path = "/admin/orders/" + order.id;

    // Prevent cash collection from being confirmed before delivery.
    assert.equal(
      (await call(path + "/payment", "PUT", { paid: true }, staff.data.token))
        .status,
      400,
    );

    // Verify delivery timestamps and ensure delivery does not imply payment.
    const delivered = await call(
      path,
      "PUT",
      { status: "Delivered" },
      staff.data.token,
    );

    assert.equal(delivered.status, 200);
    assert.ok(Number.isFinite(Date.parse(delivered.data.deliveredAt)));
    assert.equal(delivered.data.payment.status, "Due on delivery");

    // Repeated delivery updates must preserve the original delivery timestamp.
    const repeated = await call(
      path,
      "PUT",
      { status: "Delivered" },
      staff.data.token,
    );

    assert.equal(repeated.data.deliveredAt, delivered.data.deliveredAt);

    // Reversing delivery status must clear the previous delivery timestamp.
    const revised = await call(
      path,
      "PUT",
      { status: "Preparing" },
      staff.data.token,
    );

    assert.equal(revised.data.deliveredAt, undefined);

    const redelivered = await call(
      path,
      "PUT",
      { status: "Delivered" },
      staff.data.token,
    );

    assert.ok(Number.isFinite(Date.parse(redelivered.data.deliveredAt)));

    // Confirm cash collection without modifying the recorded delivery time.
    const paid = await call(
      path + "/payment",
      "PUT",
      { paid: true },
      staff.data.token,
    );

    assert.equal(paid.data.payment.status, "Paid");
    assert.ok(paid.data.payment.paidAt);
    assert.equal(paid.data.deliveredAt, redelivered.data.deliveredAt);
  } finally {
    // Release server resources and remove temporary database files.
    await new Promise((resolve) => server.close(resolve));
    rmSync(folder, { recursive: true, force: true });
  }
});

// Verify that unavailable email infrastructure returns an appropriate error.
test("missing provider is reported truthfully", async () => {
  const server = await createServer({
    dbPath: ":memory:",
    mailer: null,
    testPayments: false,
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  try {
    const r = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/forgot-password",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "unknown@example.test" }),
      },
    );

    // Report service unavailability instead of claiming successful delivery.
    assert.equal(r.status, 503);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

// Ensure temporary email provider outages do not lose orders or confirmations.
test("queued order email survives restart after a provider outage", async () => {
  const folder = mkdtempSync(join(tmpdir(), "feasts-outbox-"));
  const dbPath = join(folder, "db.sqlite");

  let server;
  let attempts = 0;

  // Start the server with an injectable email transport.
  async function start(send) {
    server = await createServer({
      testPayments: false,
      dbPath,
      mailer: { publicUrl: "https://feasts.example.test", send },
    });

    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  }

  async function close() {
    if (server?.listening)
      await new Promise((resolve) => server.close(resolve));
  }

  async function call(path, body, token) {
    const response = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api" + path,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: JSON.stringify(body),
      },
    );

    assert.ok(response.ok, await response.clone().text());
    return response.json();
  }

  // Wait for the persistent email queue to reach the expected state.
  async function until(predicate) {
    for (let i = 0; i < 100; i++) {
      if (predicate()) return;
      await new Promise((r) => setTimeout(r, 20));
    }

    assert.fail("Expected queue state was not reached");
  }

  try {
    // Simulate an email provider failure during order confirmation.
    await start(async () => {
      attempts++;
      throw new Error("Test provider outage");
    });

    const customer = await call("/register", {
      name: "Queue",
      surname: "Tester",
      email: "queue@example.test",
      password: "StrongPassword123!",
      phone: "0711234567",
      address: "Test address",
    });

    const order = await call(
      "/orders",
      {
        requestId: "queue-test",
        address: "Test address",
        paymentMethod: "cash-on-delivery",
        lines: [
          { foodId: "burger", quantity: 1, selections: { side: ["fries"] } },
        ],
      },
      customer.token,
    );

    const db = new DatabaseSync(dbPath);

    // Verify the failed delivery attempt is recorded in the persistent outbox.
    await until(
      () =>
        db
          .prepare("SELECT attempts FROM email_outbox WHERE id=?")
          .get("order-" + order.id)?.attempts === 1,
    );

    assert.equal(attempts, 1);

    // The customer order must remain saved despite the email failure.
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM orders").get().n, 1);

    await close();

    // Make the queued message eligible for immediate retry after restart.
    db.prepare("UPDATE email_outbox SET next_attempt=0 WHERE id=?").run(
      "order-" + order.id,
    );

    const received = [];

    // Restart with a working email provider to simulate service recovery.
    await start(async (message, id) => received.push({ message, id }));

    await until(
      () =>
        db
          .prepare("SELECT sent_at FROM email_outbox WHERE id=?")
          .get("order-" + order.id)?.sent_at,
    );

    // Verify exactly one confirmation is delivered with its original message ID.
    assert.equal(received.length, 1);
    assert.equal(received[0].id, "order-" + order.id);

    // Ensure the stored message content is cleared after successful delivery.
    assert.equal(
      db
        .prepare("SELECT message FROM email_outbox WHERE id=?")
        .get("order-" + order.id).message,
      "",
    );

    db.close();
  } finally {
    await close();
    rmSync(folder, { recursive: true, force: true });
  }
});