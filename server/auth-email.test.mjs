import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "./index.mjs";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";

// The injected email transport captures messages without delivering real customer emails.
test("secure recovery, receipts and cash collection", async () => {
  const folder = mkdtempSync(join(tmpdir(), "feasts-auth-"));
  const dbPath = join(folder, "db.sqlite");
  // Capture outbound messages in memory rather than sending to actual addresses.
  const emails = [];
  const server = await createServer({
    testPayments: false,
    dbPath,
    adminCredentials: {
      email: "staff@example.test",
      password: "StrongStaff123!",
    },
    mailer: {
      publicUrl: "https://feasts.example.test",
      send: async (message, id) => emails.push({ ...message, id }),
    },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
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
    assert.equal(
      (
        await call("/login", "POST", {
          email: "customer@feasts.test",
          password: "Feasts123!",
        })
      ).status,
      401,
    );
    const catalog = (await call("/catalog")).data;
    assert.equal(catalog.demo, undefined);
    assert.equal(catalog.cards, undefined);
    const account = await call("/register", "POST", registration);
    assert.equal(account.status, 201);
    assert.equal(account.data.user.cardId, undefined);
    const session = account.data.token;
    const login = await call("/login", "POST", registration);
    // Compare known and unknown account recovery responses to prevent enumeration.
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
    const link = reset.text.match(/https:\/\/[^\s]+/)[0];
    // Extract the recovery token from the captured email for security checks.
    const raw = new URL(link).searchParams.get("token");
    assert.match(raw, /^[0-9a-f]{64}$/);
    const db = new DatabaseSync(dbPath);
    // Verify the database stores a hash and expiry instead of the raw email token.
    const stored = db.prepare("SELECT * FROM password_resets").get();
    assert.equal(
      stored.token_hash,
      createHash("sha256").update(raw).digest("hex"),
    );
    assert.ok(!JSON.stringify(stored).includes(raw));
    assert.ok(stored.expires > Date.now());
    // Expired links fail, even with a valid token format.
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
    assert.equal(
      (
        await call("/reset-password", "POST", {
          token: nextRaw,
          password: "Another123!",
        })
      ).status,
      400,
    );
    assert.equal(
      (await call("/profile", "GET", undefined, session)).status,
      401,
    );
    assert.equal(
      (await call("/profile", "GET", undefined, login.data.token)).status,
      401,
    );
    assert.equal((await call("/login", "POST", registration)).status, 401);
    // Confirm only the newly selected password can authenticate the account.
    const fresh = await call("/login", "POST", {
      email: registration.email,
      password: "Updated123!",
    });
    assert.equal(fresh.status, 200);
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
    // Exercise duplicate submissions and ensure just one receipt is created.
    const results = await Promise.all([
      call("/orders", "POST", payload, fresh.data.token),
      call("/orders", "POST", payload, fresh.data.token),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 201]);
    const order = results[0].data;
    assert.equal(order.payment.status, "Due on delivery");
    // Check that the actual receipt contains the saved total and payment method.
    const receipt = await waitFor(() =>
      emails.find((m) => m.subject.startsWith("Order confirmed")),
    );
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
    assert.equal(
      (await call(path + "/payment", "PUT", { paid: true }, staff.data.token))
        .status,
      400,
    );
    // Mark the order delivered before confirming cash collection.
    const delivered = await call(path, "PUT", { status: "Delivered" }, staff.data.token);
    assert.equal(delivered.status, 200);
    assert.ok(Number.isFinite(Date.parse(delivered.data.deliveredAt)));
    assert.equal(delivered.data.payment.status, "Due on delivery");
    const repeated = await call(path, "PUT", { status: "Delivered" }, staff.data.token);
    assert.equal(repeated.data.deliveredAt, delivered.data.deliveredAt);
    const revised = await call(path, "PUT", { status: "Preparing" }, staff.data.token);
    assert.equal(revised.data.deliveredAt, undefined);
    const redelivered = await call(path, "PUT", { status: "Delivered" }, staff.data.token);
    assert.ok(Number.isFinite(Date.parse(redelivered.data.deliveredAt)));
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
    await new Promise((resolve) => server.close(resolve));
    rmSync(folder, { recursive: true, force: true });
  }
});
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
    assert.equal(r.status, 503);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

// A temporary provider outage must not lose a placed order or its confirmation.
test("queued order email survives restart after a provider outage", async () => {
  const folder = mkdtempSync(join(tmpdir(), "feasts-outbox-"));
  const dbPath = join(folder, "db.sqlite");
  let server;
  let attempts = 0;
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
  async function until(predicate) {
    for (let i = 0; i < 100; i++) {
      if (predicate()) return;
      await new Promise((r) => setTimeout(r, 20));
    }
    assert.fail("Expected queue state was not reached");
  }
  try {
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
    await until(
      () =>
        db
          .prepare("SELECT attempts FROM email_outbox WHERE id=?")
          .get("order-" + order.id)?.attempts === 1,
    );
    assert.equal(attempts, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM orders").get().n, 1);
    await close();
    db.prepare("UPDATE email_outbox SET next_attempt=0 WHERE id=?").run(
      "order-" + order.id,
    );
    const received = [];
    await start(async (message, id) => received.push({ message, id }));
    await until(
      () =>
        db
          .prepare("SELECT sent_at FROM email_outbox WHERE id=?")
          .get("order-" + order.id)?.sent_at,
    );
    assert.equal(received.length, 1);
    assert.equal(received[0].id, "order-" + order.id);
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
