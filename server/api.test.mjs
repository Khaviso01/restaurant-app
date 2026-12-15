import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "./index.mjs";
import { openDatabase, ensureSchema } from "./database.mjs";

// Exercise the complete purchase flow and admin permissions against an isolated database.
async function exerciseWorkflow(options) {
  const server = await createServer({
    testPayments: false,
    ...options,
    mailer: null,
    adminCredentials: {
      email: "staff@example.test",
      password: "SecureStaff123!",
    },
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port + "/api";
  const call = async (path, method = "GET", body, token) => {
    const r = await fetch(base + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: r.status, data: await r.json() };
  };
  try {
    // Check that guests can browse the menu but cannot place orders.
    const catalog = (await call("/catalog")).data;
    assert.equal(catalog.menu.length, 8);
    assert.equal((await call("/orders", "POST", {})).status, 401);
    const registration = {
      name: "Test",
      surname: "Customer",
      email: "test@test.example",
      password: "StrongPass123!",
      phone: "0711234567",
      address: "Demo Street",
    };
    // Verify registration returns a customer session and rejects duplicate emails.
    const registered = await call("/register", "POST", registration);
    assert.equal(registered.status, 201);
    assert.equal((await call("/register", "POST", registration)).status, 409);
    const { token, user } = registered.data;
    assert.equal(
      (await call("/admin/menu", "GET", undefined, token)).status,
      403,
    );
    const updated = await call(
      "/profile",
      "PUT",
      { ...user, name: "Updated" },
      token,
    );
    assert.equal(updated.data.name, "Updated");
    assert.equal(updated.data.cardId, undefined);
    // The edit form may omit email, but a changed email must be rejected.
    const { email: originalEmail, ...editable } = updated.data;
    assert.equal((await call("/profile", "PUT", editable, token)).status, 200);
    assert.equal(
      (
        await call(
          "/profile",
          "PUT",
          { ...editable, email: "changed@example.test" },
          token,
        )
      ).status,
      400,
    );
    assert.equal(
      (await call("/profile", "GET", undefined, token)).data.email,
      originalEmail,
    );
    // Send an invalid modifier selection to confirm server-side validation.
    const invalid = await call(
      "/orders",
      "POST",
      {
        requestId: "fail",
        paymentMethod: "cash-on-delivery",
        address: "New address",
        lines: [{ foodId: "burger", quantity: 1, selections: {} }],
      },
      token,
    );
    assert.equal(invalid.status, 400);
    // Construct a customized basket with a different delivery address.
    const payload = {
      requestId: "order-1",
      paymentMethod: "cash-on-delivery",
      address: "New address",
      lines: [
        {
          foodId: "burger",
          quantity: 2,
          selections: { side: ["fries"], extra: ["cheese"], drink: ["cola"] },
        },
      ],
    };
    assert.equal(
      (
        await call(
          "/orders",
          "POST",
          { ...payload, paymentMethod: "test-decline" },
          token,
        )
      ).status,
      400,
    );
    // Concurrent submissions of the same request must only create one order.
    const submissions = await Promise.all([
      call("/orders", "POST", payload, token),
      call("/orders", "POST", payload, token),
    ]);
    assert.deepEqual(submissions.map((r) => r.status).sort(), [200, 201]);
    const placed = submissions.find((r) => r.status === 201);
    assert.equal(submissions[0].data.id, submissions[1].data.id);
    assert.equal(placed.data.total, (8900 + 1000 + 2500) * 2 + 2500);
    assert.equal(placed.data.customerId, user.id);
    assert.equal(placed.data.address, "New address");
    assert.equal(
      (await call("/orders", "POST", payload, token)).data.id,
      placed.data.id,
    );
    // Confirm that the duplicate checkout has produced only one history entry.
    const history = await call("/orders", "GET", undefined, token);
    assert.equal(history.data.length, 1);
    const admin = await call("/login", "POST", {
      email: "staff@example.test",
      password: "SecureStaff123!",
    });
    assert.equal(admin.status, 200);
    const adminToken = admin.data.token;
    // Favourites are private, idempotent and tied to the actual order owner.
    const savedPath = "/favourites/" + placed.data.id;
    assert.equal((await call("/favourites")).status, 401);
    assert.equal(
      (await call("/favourites", "GET", undefined, adminToken)).status,
      403,
    );
    assert.equal(
      (await call("/favourites", "GET", undefined, token)).data.length,
      0,
    );
    assert.equal(
      (await call(savedPath + "/reorder", "POST", undefined, token)).status,
      404,
    );
    const other = (
      await call("/register", "POST", {
        ...registration,
        email: "other@example.test",
      })
    ).data.token;
    assert.equal((await call(savedPath, "PUT", {}, other)).status, 404);
    assert.equal(
      (await call(savedPath, "DELETE", undefined, other)).status,
      404,
    );
    assert.equal(
      (await call(savedPath + "/reorder", "POST", undefined, other)).status,
      404,
    );
    assert.equal(
      (await call(savedPath, "PUT", {}, token)).data.favourite,
      true,
    );
    assert.equal(
      (await call(savedPath, "PUT", {}, token)).data.favourite,
      true,
    );
    assert.equal(
      (await call("/favourites", "GET", undefined, token)).data.length,
      1,
    );
    assert.equal(
      (await call("/favourites", "GET", undefined, other)).data.length,
      0,
    );
    assert.equal(
      (await call("/orders", "GET", undefined, token)).data[0].favourite,
      true,
    );
    // Check that a saved order can be restored with its exact choices and quantities.
    const draft = await call(savedPath + "/reorder", "POST", undefined, token);
    assert.equal(draft.status, 200);
    assert.equal(draft.data[0].food.id, "burger");
    assert.equal(draft.data[0].quantity, 2);
    assert.deepEqual(draft.data[0].selections, payload.lines[0].selections);
    // Reordering only creates a cart draft; it must not place a second order.
    assert.equal(
      (await call("/orders", "GET", undefined, token)).data.length,
      1,
    );
    const burger = catalog.menu.find((food) => food.id === "burger");
    await call(
      "/admin/menu/burger",
      "PUT",
      { ...burger, price: burger.price + 100, available: true },
      adminToken,
    );
    assert.equal(
      (await call(savedPath + "/reorder", "POST", undefined, token)).data[0]
        .food.price,
      burger.price + 100,
    );
    await call(
      "/admin/menu/burger",
      "PUT",
      { ...burger, available: false },
      adminToken,
    );
    assert.equal(
      (await call(savedPath + "/reorder", "POST", undefined, token)).status,
      409,
    );
    await call("/admin/menu/burger", "PUT", burger, adminToken);
    assert.equal(
      (await call(savedPath, "DELETE", undefined, token)).data.favourite,
      false,
    );
    assert.equal(
      (await call("/favourites", "GET", undefined, token)).data.length,
      0,
    );
    assert.equal(
      (await call("/orders", "GET", undefined, token)).data[0].favourite,
      false,
    );
    assert.equal(
      (await call(savedPath, "PUT", {}, token)).data.favourite,
      true,
    );
    // Login again to confirm the saved order is not tied to a temporary session.
    const secondSession = (
      await call("/login", "POST", {
        email: registration.email,
        password: registration.password,
      })
    ).data.token;
    assert.equal(
      (await call("/favourites", "GET", undefined, secondSession)).data[0].id,
      placed.data.id,
    );
    const all = await call("/admin/orders", "GET", undefined, adminToken);
    assert.equal(all.data.length, 1);
    assert.equal(
      (
        await call(
          "/admin/orders/" + placed.data.id,
          "PUT",
          { status: "Preparing" },
          adminToken,
        )
      ).data.status,
      "Preparing",
    );
    assert.equal(
      (await call("/orders", "GET", undefined, token)).data[0].status,
      "Preparing",
    );
    const food = {
      name: "Test salad",
      category: "Starters",
      description: "Fresh salad",
      price: 5000,
      image: "fries",
      available: true,
      groups: [],
    };
    const created = await call("/admin/menu", "POST", food, adminToken);
    assert.equal(created.status, 201);
    const id = created.data.id;
    assert.equal(
      (
        await call(
          "/admin/menu/" + id,
          "PUT",
          { ...food, price: 6000, available: false },
          adminToken,
        )
      ).status,
      200,
    );
    assert.equal(
      (await call("/catalog")).data.menu.some((f) => f.id === id),
      false,
    );
    assert.equal(
      (await call("/admin/menu/" + id, "DELETE", undefined, adminToken)).status,
      200,
    );
    assert.equal(
      (
        await call(
          "/admin/restaurant",
          "PUT",
          { ...catalog.restaurant, deliveryFee: 3500 },
          adminToken,
        )
      ).status,
      200,
    );
    assert.equal((await call("/catalog")).data.restaurant.deliveryFee, 3500);
    assert.equal((await call("/logout", "POST", {}, token)).status, 200);
    assert.equal((await call("/profile", "GET", undefined, token)).status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("customer and administrator workflows (SQLite)", () =>
  exerciseWorkflow({ dbPath: ":memory:" }));

// Supply only an EMPTY, disposable PostgreSQL test database, never production.
test(
  "customer and administrator workflows (PostgreSQL)",
  {
    skip: !process.env.TEST_DATABASE_URL,
  },
  async () => {
    // Run this integration path only against an explicitly supplied disposable database.
    const databaseUrl = process.env.TEST_DATABASE_URL;
    const db = await openDatabase({ databaseUrl });
    try {
      // Initialize the schema and confirm the test data tables are empty.
      await ensureSchema(db);
      for (const table of [
        "users",
        "sessions",
        "menu",
        "settings",
        "orders",
        "favourites",
      ])
        assert.equal(
          await db.get("SELECT 1 FROM " + table + " LIMIT 1"),
          undefined,
          "Use an empty test database.",
        );
    } finally {
      await db.close();
    }
    // Run the same customer and administrator checks used for local SQLite.
    await exerciseWorkflow({ databaseUrl });
    // Reopening the app must retain registrations and order history.
    const restarted = await createServer({
      testPayments: false,
      databaseUrl,
      mailer: null,
      adminCredentials: {
        email: "staff@example.test",
        password: "SecureStaff123!",
      },
    });
    await new Promise((resolve) => restarted.listen(0, "127.0.0.1", resolve));
    try {
      const base = "http://127.0.0.1:" + restarted.address().port + "/api";
      const response = await fetch(base + "/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "test@test.example",
          password: "StrongPass123!",
        }),
      });
      assert.equal(response.status, 200);
      const { token, user } = await response.json();
      assert.equal(user.name, "Updated");
      // Verify persisted profile and favourite order details after reconnecting.
      const favourites = await fetch(base + "/favourites", {
        headers: { Authorization: "Bearer " + token },
      });
      const orders = await favourites.json();
      assert.equal(orders.length, 1);
      assert.equal(orders[0].status, "Preparing");
    } finally {
      await new Promise((resolve) => restarted.close(resolve));
    }
  },
);
