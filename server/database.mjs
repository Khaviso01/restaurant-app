import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

// Convert SQLite-style placeholders into PostgreSQL positional parameters.
// Parameter values remain separate from SQL statements to prevent injection.
export function postgresSql(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => "$" + ++index);
}

// Provide a consistent asynchronous database interface across both engines.
export async function openDatabase({ dbPath, databaseUrl }) {
  // Use PostgreSQL when a database connection URL is configured.
  if (databaseUrl) {
    const { Pool } = await import("pg");

    const pool = new Pool({
      connectionString: databaseUrl,
      max: 5,
      connectionTimeoutMillis: 20000,
      idleTimeoutMillis: 30000,
    });

    pool.on("error", () => console.error("Idle database connection lost."));

    // Normalise PostgreSQL operations to match the shared database interface.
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

      // Execute every transaction statement using the same pooled connection.
      async transaction(work) {
        const client = await pool.connect();

        try {
          await client.query("BEGIN");
          const result = await work(adapter(client));
          await client.query("COMMIT");
          return result;
        } catch (error) {
          // Roll back incomplete changes while preserving the original error.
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

  // Prepare the local database directory unless using in-memory storage.
  if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });

  const sqlite = new DatabaseSync(dbPath);

  // Enable write-ahead logging and enforce relational integrity.
  sqlite.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");

  // Expose SQLite operations through the same asynchronous interface.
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

    // Acquire a write lock immediately and roll back unsuccessful transactions.
    async transaction(work) {
      sqlite.exec("BEGIN IMMEDIATE");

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

  // Serialise SQLite operations to prevent concurrent requests from
  // accidentally participating in another request's transaction.
  let pending = Promise.resolve();

  const schedule = (work) => {
    const result = pending.then(work);

    // Keep the operation queue functional even when a request fails.
    pending = result.catch(() => {});

    return result;
  };

  // Route database operations through the shared execution queue.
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

// Initialise a compatible database schema while preserving JSON snapshots,
// relational ownership, authentication records, and transaction integrity.
export async function ensureSchema(db) {
  // PostgreSQL requires an explicit sequence for consistent menu ordering.
  const position =
    db.kind === "postgresql" ? ",position BIGSERIAL NOT NULL UNIQUE" : "";

  await db.exec(`
    -- Store customer and administrator accounts with unique email addresses.
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL,profile TEXT NOT NULL);

    -- Maintain authenticated sessions, hashed recovery tokens and rate limits.
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires BIGINT NOT NULL);
    CREATE TABLE IF NOT EXISTS password_resets (user_id TEXT PRIMARY KEY REFERENCES users(id),token_hash TEXT UNIQUE NOT NULL,expires BIGINT NOT NULL);
    CREATE TABLE IF NOT EXISTS auth_limits (key TEXT PRIMARY KEY,window_start BIGINT NOT NULL,attempts INTEGER NOT NULL);

    -- Persist outgoing emails and track delivery attempts for reliable retries.
    CREATE TABLE IF NOT EXISTS email_outbox (id TEXT PRIMARY KEY,message TEXT NOT NULL,next_attempt BIGINT NOT NULL,attempts INTEGER NOT NULL,claimed_until BIGINT NOT NULL,sent_at BIGINT);
    CREATE INDEX IF NOT EXISTS email_outbox_due ON email_outbox(next_attempt,claimed_until) WHERE sent_at IS NULL;

    -- Store restaurant menu items, shared settings and customer order snapshots.
    CREATE TABLE IF NOT EXISTS menu (id TEXT PRIMARY KEY,data TEXT NOT NULL${position});
    CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),created TEXT NOT NULL,data TEXT NOT NULL);

    -- Track payment requests and prevent duplicate payment initialisation.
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

    -- Restrict each customer to one active payment intent at a time.
    CREATE UNIQUE INDEX IF NOT EXISTS one_active_payment ON payment_intents(user_id) WHERE state IN ('initializing','pending');

    -- Associate saved favourite orders with individual customer accounts.
    CREATE TABLE IF NOT EXISTS favourites (
      user_id TEXT NOT NULL REFERENCES users(id),
      order_id TEXT NOT NULL REFERENCES orders(id),
      created TEXT NOT NULL,
      PRIMARY KEY (user_id, order_id)
    );

    -- Optimise customer order history, favourite retrieval and date-based queries.
    CREATE INDEX IF NOT EXISTS favourites_user_date ON favourites(user_id,created);
    CREATE INDEX IF NOT EXISTS orders_user_date ON orders(user_id,created);
    CREATE INDEX IF NOT EXISTS orders_date ON orders(created);

    -- Enforce order request idempotency using engine-specific JSON extraction.
    CREATE UNIQUE INDEX IF NOT EXISTS orders_user_request ON orders(user_id,(${db.orderRequestExpression}));
  `);
}