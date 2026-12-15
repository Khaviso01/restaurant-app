import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { ensureSchema, openDatabase, postgresSql } from "./database.mjs";
import { copySqliteToEmptyDatabase } from "./migrate-sqlite.mjs";

// Verify that SQL placeholders are converted into PostgreSQL positional parameters.
test("PostgreSQL placeholders remain parameterized", () => {
  assert.equal(
    postgresSql("SELECT * FROM users WHERE email=? AND role=?"),
    "SELECT * FROM users WHERE email=$1 AND role=$2",
  );
});

// Validate migration integrity, demo account exclusion, and target database protection.
test("migration preserves users and orders, excludes demo accounts and sessions, and refuses an occupied target", async () => {
  // Create isolated source and target databases for migration testing.
  const dir = await mkdtemp(join(tmpdir(), "feasts-migration-"));
  const path = join(dir, "source.sqlite");
  const source = await openDatabase({ dbPath: path });
  const target = await openDatabase({ dbPath: ":memory:" });

  try {
    await ensureSchema(source);

    // Seed legitimate and demonstration accounts to verify selective migration.
    await source.run(
      "INSERT INTO users VALUES (?,?,?,?,?)",
      "real",
      "real@example.test",
      "hash",
      "customer",
      "{}",
    );

    await source.run(
      "INSERT INTO users VALUES (?,?,?,?,?)",
      "demo",
      "customer@feasts.test",
      "hash",
      "customer",
      "{}",
    );

    // Seed authentication data that must not be transferred.
    await source.run(
      "INSERT INTO sessions VALUES (?,?,?)",
      "token",
      "real",
      123,
    );

    // Populate restaurant catalogue and configuration records.
    await source.run("INSERT INTO menu (id,data) VALUES (?,?)", "burger", "{}");
    await source.run("INSERT INTO settings VALUES (1,?)", "{}");

    // Associate order records with legitimate and demonstration customers.
    await source.run(
      "INSERT INTO orders VALUES (?,?,?,?)",
      "order1",
      "real",
      "2026-12-12",
      '{"requestId":"1"}',
    );

    await source.run(
      "INSERT INTO orders VALUES (?,?,?,?)",
      "order2",
      "demo",
      "2026-12-12",
      '{"requestId":"2"}',
    );

    // Seed favourite orders to verify that customer relationships are preserved.
    await source.run(
      "INSERT INTO favourites VALUES (?,?,?)",
      "real",
      "order1",
      "2026-12-12",
    );

    await source.run(
      "INSERT INTO favourites VALUES (?,?,?)",
      "demo",
      "order2",
      "2026-12-12",
    );

    // Execute migration and verify the number of transferred records.
    assert.deepEqual(await copySqliteToEmptyDatabase(path, target), {
      users: 1,
      menu: 1,
      settings: 1,
      orders: 1,
      favourites: 1,
    });

    // Confirm legitimate customer data and favourite order ownership are retained.
    assert.equal((await target.get("SELECT id FROM users")).id, "real");

    assert.equal(
      (await target.get("SELECT order_id FROM favourites")).order_id,
      "order1",
    );

    // Existing authentication sessions must not survive migration.
    assert.equal((await target.all("SELECT * FROM sessions")).length, 0);

    // Reject migration into an occupied database to prevent data conflicts.
    await assert.rejects(copySqliteToEmptyDatabase(path, target), /not empty/);

    // Ensure migration does not modify the original customer records.
    assert.equal((await source.all("SELECT * FROM users")).length, 2);
  } finally {
    // Release database connections and remove temporary migration files.
    await source.close();
    await target.close();
    await rm(dir, { recursive: true, force: true });
  }
});