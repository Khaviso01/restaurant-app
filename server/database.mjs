import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

// Convert placeholders in our static SQL statements to PostgreSQL parameters.
// Values are always passed separately, never interpolated into SQL.
export function postgresSql(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => "$" + ++index);
}

// Shared asynchronous interface keeps the API independent of its database engine.
export async function openDatabase({ dbPath, databaseUrl }) {
  // Select the hosted PostgreSQL adapter only when a connection URL is configured.
  if (databaseUrl) {
    const { Pool } = await import("pg");
    const pool = new Pool({
      connectionString: databaseUrl,
      max: 5,
      connectionTimeoutMillis: 20000,
      idleTimeoutMillis: 30000,
    });
    pool.on("error", () => console.error("Idle database connection lost."));
    // Expose identical get, all, run and exec methods for PostgreSQL and SQLite.
    const adapter = (client) => ({
      kind: "postgresql",
      menuOrder: "position",
      orderRequestExpression: "(data::jsonb ->> 'requestId')",
      async get(sql, ...values) {
        return (await client.query(postgresSql(sql), values)).rows[0];
      },
      async all(sql, ...values) {
        return (await client.query(postgresSql(sql), values)).rows;
      },
      async run(sql, ...values) {
        return {
          changes: (await client.query(postgresSql(sql), values)).rowCount,
        };
      },
      async exec(sql) {
        await client.query(sql);
      },
    });
    return {
      ...adapter(pool),
      // A transaction must use the same connection for every statement.
      async transaction(work) {
        // Reserve one pool connection for the entire transaction.
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const result = await work(adapter(client));
          await client.query("COMMIT");
          return result;
        } catch (error) {
          // Attempt rollback without masking the original database error.
          await client.query("ROLLBACK").catch(() => {});
          throw error;
        } finally {
          client.release();
        }
      },
      async close() {
        await pool.end();
      },
    };
  }

  // Create the local data directory before opening the SQLite database file.
  if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");
  // Wrap synchronous SQLite statements in the shared asynchronous adapter.
  const adapter = {
    kind: "sqlite",
    menuOrder: "rowid",
    orderRequestExpression: "json_extract(data,'$.requestId')",
    async get(sql, ...values) {
      return sqlite.prepare(sql).get(...values);
    },
    async all(sql, ...values) {
      return sqlite.prepare(sql).all(...values);
    },
    async run(sql, ...values) {
      return { changes: Number(sqlite.prepare(sql).run(...values).changes) };
    },
    async exec(sql) {
      sqlite.exec(sql);
    },
    // Used during startup and offline migration, before HTTP requests can run.
    async transaction(work) {
      sqlite.exec("BEGIN IMMEDIATE");
      // Execute every transaction statement before committing its changes.
      try {
        const result = await work(adapter);
        sqlite.exec("COMMIT");
        return result;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
    async close() {
      sqlite.close();
    },
  };
  // Serialize SQLite operations so concurrent HTTP requests cannot join another transaction.
  let pending = Promise.resolve();
  const schedule = (work) => {
    // Chain each operation after the previous one, even if a request failed.
    const result = pending.then(work);
    pending = result.catch(() => {});
    return result;
  };
  // Route public SQLite operations through the serialization queue.
  return {
    ...adapter,
    ...Object.fromEntries(
      ["get", "all", "run", "exec", "transaction", "close"].map((key) => [
        key,
        (...args) => schedule(() => adapter[key](...args)),
      ]),
    ),
  };
}

// Both engines preserve the existing JSON snapshots and relational ownership.
// PostgreSQL uses an explicit sequence for menu display order instead of rowid.
export async function ensureSchema(db) {
  // Choose the ordering expression supported by the selected database.
  const position =
    db.kind === "postgresql" ? ",position BIGSERIAL NOT NULL UNIQUE" : "";
  // PostgreSQL BYTEA and SQLite BLOB both retain the original image bytes.
  const imageType = db.kind === "postgresql" ? "BYTEA" : "BLOB";
  // Create the storage tables and indexes without overwriting existing restaurant data.
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL,profile TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS google_identities (
      subject TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS google_oauth_flows (
      state TEXT PRIMARY KEY,
      secret_hash TEXT NOT NULL,
      receipt_hash TEXT,
      verifier TEXT NOT NULL,
      nonce TEXT NOT NULL,
      platform TEXT NOT NULL,
      status TEXT NOT NULL,
      identity TEXT,
      expires BIGINT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS google_oauth_expiry ON google_oauth_flows(expires);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires BIGINT NOT NULL);
    CREATE TABLE IF NOT EXISTS password_resets (user_id TEXT PRIMARY KEY REFERENCES users(id),token_hash TEXT UNIQUE NOT NULL,expires BIGINT NOT NULL);
    CREATE TABLE IF NOT EXISTS auth_limits (key TEXT PRIMARY KEY,window_start BIGINT NOT NULL,attempts INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS email_outbox (id TEXT PRIMARY KEY,message TEXT NOT NULL,next_attempt BIGINT NOT NULL,attempts INTEGER NOT NULL,claimed_until BIGINT NOT NULL,sent_at BIGINT);
    CREATE INDEX IF NOT EXISTS email_outbox_due ON email_outbox(next_attempt,claimed_until) WHERE sent_at IS NULL;
    CREATE TABLE IF NOT EXISTS menu (id TEXT PRIMARY KEY,data TEXT NOT NULL${position});
    CREATE TABLE IF NOT EXISTS menu_images (
      id TEXT PRIMARY KEY,
      mime TEXT NOT NULL CHECK(mime IN ('image/jpeg','image/png','image/webp')),
      bytes ${imageType} NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),created TEXT NOT NULL,data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS payment_intents (
      reference TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id),
      request_id TEXT NOT NULL,
      data TEXT NOT NULL,
      authorization_url TEXT,
      state TEXT NOT NULL,
      created BIGINT NOT NULL,
      UNIQUE(user_id,request_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_active_payment ON payment_intents(user_id) WHERE state IN ('initializing','pending');
    CREATE TABLE IF NOT EXISTS favourites (
      user_id TEXT NOT NULL REFERENCES users(id),
      order_id TEXT NOT NULL REFERENCES orders(id),
      created TEXT NOT NULL,
      PRIMARY KEY (user_id, order_id)
    );
    CREATE INDEX IF NOT EXISTS favourites_user_date ON favourites(user_id,created);
    CREATE INDEX IF NOT EXISTS orders_user_date ON orders(user_id,created);
    CREATE INDEX IF NOT EXISTS orders_date ON orders(created);
    CREATE UNIQUE INDEX IF NOT EXISTS orders_user_request ON orders(user_id,(${db.orderRequestExpression}));
  `);
}
