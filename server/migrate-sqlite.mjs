import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { ensureSchema, openDatabase } from "./database.mjs";

// Migrate existing data without modifying the source database or transferring demo accounts.
export async function copySqliteToEmptyDatabase(sourcePath, target) {
  if (!existsSync(sourcePath))
    throw new Error("SQLite source file does not exist.");

  // Open the source in read-only mode to protect existing records.
  const source = new DatabaseSync(sourcePath, { readOnly: true });

  try {
    // Exclude retired demonstration accounts from the migration.
    const users = source
      .prepare(
        "SELECT * FROM users WHERE email NOT IN ('admin@feasts.test','customer@feasts.test')",
      )
      .all();

    const userIds = new Set(users.map((row) => row.id));

    // Preserve the original menu ordering and restaurant configuration.
    const menu = source
      .prepare("SELECT id,data FROM menu ORDER BY rowid")
      .all();

    const settings = source.prepare("SELECT id,data FROM settings").all();

    // Transfer only orders belonging to eligible customer accounts.
    const orders = source
      .prepare("SELECT * FROM orders ORDER BY created")
      .all()
      .filter((row) => userIds.has(row.user_id));

    const owners = new Map(orders.map((row) => [row.id, row.user_id]));

    // Support older databases without a favourites table and preserve valid ownership.
    const favourites = source
      .prepare(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='favourites'",
      )
      .get()
      ? source
          .prepare("SELECT * FROM favourites")
          .all()
          .filter((row) => owners.get(row.order_id) === row.user_id)
      : [];

    // Retrieve payment records when the source database supports Paystack integration.
    const paymentIntents = source
      .prepare(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='payment_intents'",
      )
      .get()
      ? source
          .prepare("SELECT * FROM payment_intents")
          .all()
          .filter((row) => userIds.has(row.user_id))
      : [];

    // Prevent migration while eligible accounts have unresolved payment transactions.
    if (
      paymentIntents.some((row) =>
        ["initializing", "pending"].includes(row.state),
      )
    )
      throw new Error(
        "Resolve pending Paystack payments before migrating the database.",
      );

    await ensureSchema(target);

    // Perform migration atomically to prevent partially transferred data.
    return await target.transaction(async (tx) => {
      // Reject occupied target databases, including those containing only seeded data.
      for (const table of [
        "users",
        "sessions",
        "menu",
        "settings",
        "orders",
        "favourites",
        "payment_intents",
      ])
        if (await tx.get("SELECT 1 FROM " + table + " LIMIT 1"))
          throw new Error("Target database is not empty. Migration cancelled.");

      // Preserve account identities, password hashes, roles, and profile information.
      for (const r of users)
        await tx.run(
          "INSERT INTO users (id,email,password,role,profile) VALUES (?,?,?,?,?)",
          r.id,
          r.email,
          r.password,
          r.role,
          r.profile,
        );

      // Transfer restaurant catalogue and configuration records.
      for (const r of menu)
        await tx.run("INSERT INTO menu (id,data) VALUES (?,?)", r.id, r.data);

      for (const r of settings)
        await tx.run(
          "INSERT INTO settings (id,data) VALUES (?,?)",
          r.id,
          r.data,
        );

      // Preserve historical order records and their original customer relationships.
      for (const r of orders)
        await tx.run(
          "INSERT INTO orders (id,user_id,created,data) VALUES (?,?,?,?)",
          r.id,
          r.user_id,
          r.created,
          r.data,
        );

      // Transfer resolved payment records while retaining transaction references.
      for (const r of paymentIntents)
        await tx.run(
          "INSERT INTO payment_intents(reference,user_id,request_id,data,authorization_url,state,created) VALUES(?,?,?,?,?,?,?)",
          r.reference,
          r.user_id,
          r.request_id,
          r.data,
          r.authorization_url,
          r.state,
          r.created,
        );

      // Restore favourite order relationships after their parent records exist.
      for (const r of favourites)
        await tx.run(
          "INSERT INTO favourites (user_id,order_id,created) VALUES (?,?,?)",
          r.user_id,
          r.order_id,
          r.created,
        );

      // Return migrated record counts for verification.
      return {
        users: users.length,
        menu: menu.length,
        settings: settings.length,
        orders: orders.length,
        favourites: favourites.length,
      };
    });
  } finally {
    // Release the source connection regardless of migration outcome.
    source.close();
  }
}

// Execute the migration when this module is run directly from the command line.
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const sourcePath = process.argv[2];

  // Require a source file and privately configured PostgreSQL connection URL.
  if (!sourcePath || !process.env.DATABASE_URL)
    throw new Error(
      "Provide a SQLite file path and set DATABASE_URL in your private environment.",
    );

  const target = await openDatabase({ databaseUrl: process.env.DATABASE_URL });

  try {
    console.log(
      "Migration complete:",
      await copySqliteToEmptyDatabase(sourcePath, target),
    );
  } finally {
    await target.close();
  }
}