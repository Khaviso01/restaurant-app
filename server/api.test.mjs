import assert from "node:assert/strict";
import { test } from "node:test";
import { ensureSchema, openDatabase } from "./database.mjs";
import { createServer } from "./index.mjs";

// Exercise customer purchases and administrator permissions against an isolated database.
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

  // Start the test server on an automatically assigned local port.
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port + "/api";

  // Reusable API request helper with optional authentication and JSON payloads.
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
    // Verify the seeded catalogue and reject unauthenticated order submissions.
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

    // Verify successful registration and duplicate account prevention.
    const registered = await call("/register", "POST", registration);
    assert.equal(registered.status, 201);
    assert.equal((await call("/register", "POST", registration)).status, 409);

    const { token, user } = registered.data;

    // Prevent customer accounts from accessing administrator endpoints.
    assert.equal(
      (await call("/admin/menu", "GET", undefined, token)).status,
      403,
    );

    // Verify profile updates without exposing a card identifier.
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

    // Reject orders that do not satisfy required meal modifier selections.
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

    // Prepare a valid cash-on-delivery order with customised meal selections.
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

    // Reject test payment methods when test payments are disabled.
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

    // Verify order identity, server-calculated pricing, ownership, and delivery details.
    assert.equal(submissions[0].data.id, submissions[1].data.id);
    assert.equal(placed.data.total, (8900 + 1000 + 2500) * 2 + 2500);
    assert.equal(placed.data.customerId, user.id);
    assert.equal(placed.data.address, "New address");

    assert.equal(
      (await call("/orders", "POST", payload, token)).data.id,
      placed.data.id,
    );

    const history = await call("/orders", "GET", undefined, token);
    assert.equal(history.data.length, 1);

    // Authenticate the administrator for protected management operations.
    const admin = await call("/login", "POST", {
      email: "staff@example.test",
      password: "SecureStaff123!",
    });

    assert.equal(admin.status, 200);
    const adminToken = admin.data.token;

    // Favourites are private, idempotent, and tied to the actual order owner.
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

    // Register another customer to verify cross-account access restrictions.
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

    // Repeated favourite requests must not create duplicate saved orders.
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

    // Verify that reordering restores the original meal quantities and selections.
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

    // Reordered meals must use current menu prices rather than historical prices.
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

    // Prevent customers from reordering meals that are no longer available.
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

    // Restore the original menu item and verify favourite removal.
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

    // Verify administrator order access and customer-visible fulfilment updates.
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

    // Prepare a new menu item for administrator CRUD testing.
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

    // Ensure unavailable menu items are excluded from the customer catalogue.
    assert.equal(
      (await call("/catalog")).data.menu.some((f) => f.id === id),
      false,
    );

    assert.equal(
      (await call("/admin/menu/" + id, "DELETE", undefined, adminToken)).status,
      200,
    );

    // Verify restaurant settings updates are reflected in the shared catalogue.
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

    // Confirm logout invalidates the customer's authentication token.
    assert.equal((await call("/logout", "POST", {}, token)).status, 200);
    assert.equal((await call("/profile", "GET", undefined, token)).status, 401);
  } finally {
    // Release server resources even when an assertion fails.
    await new Promise((resolve) => server.close(resolve));
  }
}

// Execute the integration workflow using an isolated in-memory SQLite database.
test("customer and administrator workflows (SQLite)", () =>
  exerciseWorkflow({ dbPath: ":memory:" }));

// Supply only an EMPTY, disposable PostgreSQL test database, never production.
test(
  "customer and administrator workflows (PostgreSQL)",
  {
    // Skip PostgreSQL integration testing when no test database is configured.
    skip: !process.env.TEST_DATABASE_URL,
  },
  async () => {
    const databaseUrl = process.env.TEST_DATABASE_URL;
    const db = await openDatabase({ databaseUrl });

    try {
      await ensureSchema(db);

      // Verify that the database contains no existing application records.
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

    // Run the same integration scenarios against PostgreSQL.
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

      // Authenticate the previously registered customer after restarting the server.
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

      // Verify that saved favourites and updated order statuses remain persistent.
      const favourites = await fetch(base + "/favourites", {
        headers: { Authorization: "Bearer " + token },
      });

      const orders = await favourites.json();

      assert.equal(orders.length, 1);
      assert.equal(orders[0].status, "Preparing");
    } finally {
      // Shut down the restarted server after persistence verification.
      await new Promise((resolve) => restarted.close(resolve));
    }
  },
);