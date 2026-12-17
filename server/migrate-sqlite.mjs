import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ensureSchema, openDatabase } from "./database.mjs";

// Copy the local customer data to an empty database without modifying the source.
// Known demo accounts and their orders are excluded; sessions are never copied.
export async function copySqliteToEmptyDatabase(sourcePath, target) {
  if (!existsSync(sourcePath))
    throw new Error("SQLite source file does not exist.");
  // Open the source read-only to preserve the original local data.
  const source = new DatabaseSync(sourcePath, { readOnly: true });
  try {
    const users = source
      .prepare(
        "SELECT * FROM users WHERE email NOT IN ('admin@feasts.test','customer@feasts.test')",
      )
      .all();
    // Record retained user IDs before filtering orders and favourites.
    const userIds = new Set(users.map((row) => row.id));
    // Preserve persistent Google account links, but never in-flight OAuth credentials.
    const googleIdentities = source.prepare(
      "SELECT 1 FROM sqlite_master WHERE type='table' AND name='google_identities'",
    ).get() ? source.prepare("SELECT subject,user_id FROM google_identities").all()
      .filter((row) => userIds.has(row.user_id)) : [];
    const menu = source
      .prepare("SELECT id,data FROM menu ORDER BY rowid")
      .all();
    // Older SQLite databases may not yet contain the upload table.
    const images = source.prepare(
      "SELECT 1 FROM sqlite_master WHERE type='table' AND name='menu_images'",
    ).get() ? source.prepare("SELECT id,mime,bytes FROM menu_images").all() : [];
    const settings = source.prepare("SELECT id,data FROM settings").all();
    const orders = source
      .prepare("SELECT * FROM orders ORDER BY created")
      .all()
      .filter((row) => userIds.has(row.user_id));
    // Map orders to their owners so favourites cannot be copied for removed accounts.
    const owners = new Map(orders.map((row) => [row.id, row.user_id]));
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
    // Retain payment intents only for customers that are being migrated.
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
    // Reject snapshots with incompatible or unfinished payment state before importing.
    if (
      paymentIntents.some((row) =>
        ["initializing", "pending"].includes(row.state),
      )
    )
      throw new Error(
        "Resolve pending Paystack payments before migrating the database.",
      );
    await ensureSchema(target);
    // Refuse to overwrite existing data, even if only the seed menu is present.
    return await target.transaction(async (tx) => {
      // Check every destination table before copying data.
      for (const table of [
        "users",
        "sessions",
        "google_identities",
        "google_oauth_flows",
        "menu",
        "menu_images",
        "settings",
        "orders",
        "favourites",
        "payment_intents",
      ])
        if (await tx.get("SELECT 1 FROM " + table + " LIMIT 1"))
          throw new Error("Target database is not empty. Migration cancelled.");
      // Copy users first so related records can reference their original IDs.
      for (const r of users)
        await tx.run(
          "INSERT INTO users (id,email,password,role,profile) VALUES (?,?,?,?,?)",
          r.id,
          r.email,
          r.password,
          r.role,
          r.profile,
        );
      for (const r of googleIdentities)
        await tx.run("INSERT INTO google_identities (subject,user_id) VALUES (?,?)", r.subject, r.user_id);
      // Preserve original photo bytes and identifiers so references remain valid.
      for (const r of images)
        await tx.run("INSERT INTO menu_images (id,mime,bytes) VALUES (?,?,?)", r.id, r.mime, Buffer.from(r.bytes));
      for (const r of menu)
        await tx.run("INSERT INTO menu (id,data) VALUES (?,?)", r.id, r.data);
      for (const r of settings)
        await tx.run(
          "INSERT INTO settings (id,data) VALUES (?,?)",
          r.id,
          r.data,
        );
      // Preserve order snapshots, ownership and timestamps exactly.
      for (const r of orders)
        await tx.run(
          "INSERT INTO orders (id,user_id,created,data) VALUES (?,?,?,?)",
          r.id,
          r.user_id,
          r.created,
          r.data,
        );
      // Preserve gateway references while copying payment history.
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
      // Restore favourites after their referenced users and orders exist.
      for (const r of favourites)
        await tx.run(
          "INSERT INTO favourites (user_id,order_id,created) VALUES (?,?,?)",
          r.user_id,
          r.order_id,
          r.created,
        );
      // Report the number of records copied for each migrated resource.
      return {
        users: users.length,
        menu: menu.length,
        images: images.length,
        settings: settings.length,
        orders: orders.length,
        favourites: favourites.length,
      };
    });
  } finally {
    source.close();
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  // Require a source file and PostgreSQL URL when invoked as a command.
  const sourcePath = process.argv[2];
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
