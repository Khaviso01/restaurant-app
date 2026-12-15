// Verify sandbox checkout and ensure test-card access is rejected when the simulator is disabled.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "./index.mjs";

const adminCredentials = {
  email: "staff@example.test",
  password: "StrongStaff123!",
};
const account = {
  name: "Test",
  surname: "Customer",
  email: "buyer@example.test",
  password: "StrongPass123!",
  phone: "0711234567",
  address: "12 Test Street",
};
const order = {
  requestId: "sandbox-one",
  address: account.address,
  paymentMethod: "test-card",
  lines: [{ foodId: "burger", quantity: 1, selections: { side: ["fries"] } }],
};

async function run(testPayments, fn) {
  const messages = [];
  const server = await createServer({
    dbPath: ":memory:",
    testPayments,
    adminCredentials,
    mailer: {
      publicUrl: "http://localhost:3000",
      send: async (message) => messages.push(message),
    },
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const call = async (path, method = "GET", body, token) => {
    const response = await fetch(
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
    return { status: response.status, data: await response.json() };
  };
  try {
    await fn(call, messages);
  } finally {
    await new Promise((r) => server.close(r));
  }
}

test("local registration, saved sandbox selection, decline, successful order and labelled email", async () => {
  await run(true, async (call, messages) => {
    assert.equal((await call("/catalog")).data.cards.length, 3);
    assert.equal(
      (
        await call("/register", "POST", {
          ...account,
          cardId: "real-card-number",
        })
      ).status,
      400,
    );
    const registered = await call("/register", "POST", {
      ...account,
      cardId: "test-mastercard",
    });
    assert.equal(registered.status, 201);
    assert.equal(registered.data.user.cardId, "test-mastercard");
    const token = registered.data.token;
    const logged = await call("/login", "POST", account);
    assert.equal(logged.data.user.cardId, "test-mastercard");
    const profile = await call(
      "/profile",
      "PUT",
      { ...account, name: "Updated" },
      token,
    );
    assert.equal(profile.data.cardId, "test-mastercard");
    // Check that registration without an explicit test card receives the supported default.
    const defaultAccount = await call("/register", "POST", {
      ...account,
      email: "other@example.test",
    });
    assert.equal(defaultAccount.data.user.cardId, "test-visa");
    assert.equal(
      (
        await call(
          "/orders",
          "POST",
          { ...order, cardId: "test-decline" },
          token,
        )
      ).status,
      402,
    );
    assert.equal(
      (await call("/orders", "GET", undefined, token)).data.length,
      0,
    );
    // Confirm a successful sandbox payment produces a labelled order.
    const placed = await call(
      "/orders",
      "POST",
      { ...order, cardId: "test-mastercard" },
      token,
    );
    assert.equal(placed.status, 201);
    assert.equal(placed.data.payment.mode, "test-card");
    assert.equal(placed.data.payment.status, "Paid (test)");
    assert.equal(placed.data.payment.last4, "4444");
    for (let i = 0; i < 100 && !messages.length; i++)
      await new Promise((r) => setTimeout(r, 20));
    // Require a single test receipt stating that no actual money was charged.
    assert.equal(messages.length, 1);
    assert.match(messages[0].subject, /^\[TEST\]/);
    assert.match(messages[0].text, /No money was charged/);
    const staff = await call("/login", "POST", adminCredentials);
    const all = await call("/admin/orders", "GET", undefined, staff.data.token);
    assert.equal(all.data[0].id, placed.data.id);
    assert.equal(
      (
        await call(
          "/admin/orders/" + placed.data.id,
          "PUT",
          { status: "Delivered" },
          staff.data.token,
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await call(
          "/admin/orders/" + placed.data.id + "/payment",
          "PUT",
          { paid: true },
          staff.data.token,
        )
      ).status,
      400,
    );
  });
});
test("cash-only mode does not expose or accept sandbox cards", async () => {
  await run(false, async (call) => {
    assert.equal((await call("/catalog")).data.cards, undefined);
    const registered = await call("/register", "POST", account);
    assert.equal(registered.status, 201);
    assert.equal(registered.data.user.cardId, undefined);
    assert.equal(
      (
        await call(
          "/orders",
          "POST",
          { ...order, cardId: "test-visa" },
          registered.data.token,
        )
      ).status,
      400,
    );
    assert.equal(
      (
        await call(
          "/orders",
          "POST",
          { ...order, paymentMethod: "cash-on-delivery" },
          registered.data.token,
        )
      ).status,
      201,
    );
  });
});
