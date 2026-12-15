import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { createServer } from "./index.mjs";

// Verify backwards compatibility and favourite order persistence across server restarts.
test("favourites survive restart and older orders retain their customisations", async () => {
  const folder = mkdtempSync(join(tmpdir(), "feasts-favourites-"));
  const dbPath = join(folder, "test.sqlite");

  let server;
  let base;

  // Start the server using the same persistent test database.
  async function start() {
    server = await createServer({ dbPath, mailer: null });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    base = "http://127.0.0.1:" + server.address().port + "/api";
  }

  async function close() {
    if (server?.listening)
      await new Promise((resolve) => server.close(resolve));
  }

  // Reusable API request helper with optional authentication.
  async function call(path, method = "GET", body, token) {
    const res = await fetch(base + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

    return { status: res.status, data: await res.json() };
  }

  const login = () =>
    call("/login", "POST", {
      email: "history@example.test",
      password: "HistoryPass123!",
    });

  try {
    await start();

    // Register a customer whose order history will be used for compatibility testing.
    assert.equal(
      (
        await call("/register", "POST", {
          name: "History",
          surname: "Customer",
          email: "history@example.test",
          password: "HistoryPass123!",
          phone: "0711234567",
          address: "Test address",
        })
      ).status,
      201,
    );

    const { token } = (await login()).data;

    const selections = {
      side: ["fries"],
      extra: ["cheese"],
      drink: ["cola"],
    };

    // Create an order containing meal quantities and customisation selections.
    const order = await call(
      "/orders",
      "POST",
      {
        requestId: "legacy-order",
        address: "Test address",
        paymentMethod: "cash-on-delivery",
        lines: [{ foodId: "burger", quantity: 2, selections }],
      },
      token,
    );

    assert.equal(order.status, 201);

    await close();

    // Simulate a legacy database without explicit selections or a favourites table.
    const db = new DatabaseSync(dbPath);
    const legacy = order.data;

    delete legacy.lines[0].selections;

    db.prepare("UPDATE orders SET data=? WHERE id=?").run(
      JSON.stringify(legacy),
      legacy.id,
    );

    db.exec("DROP TABLE favourites");
    db.close();

    // Restart the server to verify automatic schema initialisation.
    await start();

    const currentToken = (await login()).data.token;
    const savedPath = "/favourites/" + legacy.id;

    assert.equal((await call(savedPath, "PUT", {}, currentToken)).status, 200);

    // Verify that legacy orders can be reordered with their original customisations.
    const draft = await call(
      savedPath + "/reorder",
      "POST",
      undefined,
      currentToken,
    );

    assert.equal(draft.status, 200);
    assert.deepEqual(draft.data[0].selections, selections);
    assert.equal(draft.data[0].quantity, 2);

    await close();

    // Confirm saved favourites remain available after another restart and login.
    await start();

    const nextToken = (await login()).data.token;
    const list = await call("/favourites", "GET", undefined, nextToken);

    assert.equal(list.data.length, 1);
    assert.equal(list.data[0].id, legacy.id);
  } finally {
    // Release server resources and remove temporary database files.
    await close();
    rmSync(folder, { recursive: true, force: true });
  }
});