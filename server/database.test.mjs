// Verify parameterised database queries and SQLite-to-PostgreSQL migration without altering the source.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase, ensureSchema, postgresSql } from "./database.mjs";
import { copySqliteToEmptyDatabase } from "./migrate-sqlite.mjs";

test("PostgreSQL placeholders remain parameterized", () => {
  assert.equal(
    postgresSql("SELECT * FROM users WHERE email=? AND role=?"),
    "SELECT * FROM users WHERE email=$1 AND role=$2",
  );
});

test("migration preserves users and orders, excludes demo accounts and sessions, and refuses an occupied target", async () => {
  const dir = await mkdtemp(join(tmpdir(), "feasts-migration-"));
  const path = join(dir, "source.sqlite");
  // Prepare isolated source and destination databases for migration testing.
  const source = await openDatabase({ dbPath: path });
  const target = await openDatabase({ dbPath: ":memory:" });
  try {
    await ensureSchema(source);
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
    await source.run(
      "INSERT INTO sessions VALUES (?,?,?)",
      "token",
      "real",
      123,
    );
    await source.run("INSERT INTO menu (id,data) VALUES (?,?)", "burger", "{}");
    const imageBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    await source.run("INSERT INTO menu_images (id,mime,bytes) VALUES (?,?,?)", "photo", "image/png", imageBytes);
    await source.run("INSERT INTO settings VALUES (1,?)", "{}");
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
    // Preserve the stable Google identity for a customer when migrating databases.
    await source.run("INSERT INTO google_identities (subject,user_id) VALUES (?,?)", "google-subject", "real");
    await source.run("INSERT INTO google_identities (subject,user_id) VALUES (?,?)", "demo-subject", "demo");
    // Verify the reported record counts after filtering retired demo data.
    assert.deepEqual(await copySqliteToEmptyDatabase(path, target), {
      users: 1,
      menu: 1,
      images: 1,
      settings: 1,
      orders: 1,
      favourites: 1,
    });
    assert.deepEqual(Buffer.from((await target.get("SELECT bytes FROM menu_images WHERE id=?", "photo")).bytes), imageBytes);
    assert.equal((await target.get("SELECT id FROM users")).id, "real");
    assert.equal(
      (await target.get("SELECT order_id FROM favourites")).order_id,
      "order1",
    );
    assert.equal((await target.all("SELECT * FROM sessions")).length, 0);
    assert.equal((await target.all("SELECT * FROM google_oauth_flows")).length, 0);
    assert.deepEqual((await target.all("SELECT subject,user_id FROM google_identities")).map((row) => ({ ...row })),
      [{ subject: "google-subject", user_id: "real" }]);
    // Ensure repeating migration into a populated target is rejected.
    await assert.rejects(copySqliteToEmptyDatabase(path, target), /not empty/);
    // Confirm the original database remains unchanged.
    assert.equal((await source.all("SELECT * FROM users")).length, 2);
  } finally {
    await source.close();
    await target.close();
    await rm(dir, { recursive: true, force: true });
  }
});
