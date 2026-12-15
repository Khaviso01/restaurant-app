import {
  createHash,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { ensureSchema, openDatabase } from "./database.mjs";
import {
  changedMessage,
  createMailer,
  orderMessage,
  queueEmail,
  resetMessage,
  startOutbox,
} from "./email.mjs";
import {
  activePayment,
  createPaymentService,
  lockCustomer,
} from "./payment-service.mjs";
import { createPaystack } from "./paystack.mjs";
import { restaurant, seedMenu } from "./seed.mjs";
import { findTestCard, testCards } from "./test-payments.mjs";

// Resolve application paths relative to the server module.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const hashToken = (token) => createHash("sha256").update(token).digest("hex");
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};
// Validate and normalise required text fields before processing requests.
const text = (value, name, max = 300) => {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    fail(400, "Enter a valid " + name + ".");
  return value.trim();
};
const email = (value) => {
  const result = text(value, "email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result))
    fail(400, "Enter a valid email address.");
  return result;
};
const integer = (v, min, max, label) => {
  if (!Number.isSafeInteger(v) || v < min || v > max)
    fail(400, "Invalid " + label + ".");
  return v;
};
// Password hashing with an individual random salt.
function passwordHash(password) {
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  )
    fail(400, "Password must be 8–128 characters.");
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}
// Compare derived password hashes using a timing-safe comparison.
function verifyPassword(password, stored) {
  if (typeof password !== "string" || password.length > 128) return false;
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(
    Buffer.from(hash, "hex"),
    scryptSync(password, salt, 64),
  );
}
const parse = (v) => JSON.parse(v);
const statuses = [
  "Pending",
  "Preparing",
  "Out for delivery",
  "Delivered",
  "Cancelled",
];
// Retire the original shared demo identities without deleting historical records.
const retired = (e) =>
  ["admin@feasts.test", "customer@feasts.test"].includes(e);

const genericReset =
  "If an account exists for this email, a password reset link will be sent.";
// Use Neon PostgreSQL when configured; keep SQLite for local development.
export async function createServer({
  dbPath,
  databaseUrl = dbPath ? undefined : process.env.DATABASE_URL,
  // The legacy simulator is opt-in; real card entry is always hosted by Paystack.
  testPayments = process.env.ENABLE_LEGACY_TEST_CARDS === "true",
  paystack = createPaystack(),
  mailer = createMailer(),
  adminCredentials = {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  },
  downloadDir = resolve(root, "downloads"),
} = {}) {
  if (!databaseUrl && !dbPath && process.env.REQUIRE_DATABASE_URL === "true")
    throw new Error("DATABASE_URL is required for hosted deployments.");
  if (process.env.REQUIRE_EMAIL === "true" && !mailer)
    throw new Error(
      "Set RESEND_API_KEY and EMAIL_FROM to enable transactional email.",
    );
  const db = await openDatabase({
    dbPath:
      dbPath || process.env.DB_PATH || resolve(root, "data/feasts.sqlite"),
    databaseUrl,
  });
  try {
    await ensureSchema(db);
    // Seed just once, even if multiple instances start at the same time.
    await db.transaction(async (tx) => {
      const inserted = await tx.run(
        "INSERT INTO settings (id,data) VALUES (1,?) ON CONFLICT (id) DO NOTHING",
        JSON.stringify(restaurant),
      );
      if (inserted.changes)
        for (const item of seedMenu)
          await tx.run(
            "INSERT INTO menu (id,data) VALUES (?,?)",
            item.id,
            JSON.stringify(item),
          );
    });
  } catch (error) {
    await db.close();
    throw error;
  }
  // Control whether sandbox transactions appear in administrator order records.
  const includeSandboxOrders =
    testPayments ||
    paystack?.mode === "test" ||
    process.env.ENABLE_TEST_PAYMENTS === "true" ||
    (!databaseUrl &&
      process.env.ENABLE_TEST_PAYMENTS !== "false" &&
      process.env.REQUIRE_DATABASE_URL !== "true");
  if (paystack) testPayments = false;
  const visibleOrder = (order) =>
    !retired(order.customerEmail) &&
    order.payment?.mode !== "simulation" &&
    (!["test-card", "paystack-test"].includes(order.payment?.mode) ||
      includeSandboxOrders);
  // Expose account details without retaining legacy card data in production responses.
  const profile = (row) => {
    const { cardId, ...details } = parse(row.profile);
    return {
      ...details,
      id: row.id,
      email: row.email,
      role: row.role,
      ...(testPayments && row.role === "customer"
        ? { cardId: findTestCard(cardId)?.id || testCards[0].id }
        : {}),
    };
  };
  // Validate registration details and enforce unique account emails.
  async function createUser(data, role = "customer") {
    const e = email(data.email);
    if (retired(e)) fail(400, "This email address is reserved.");
    const p = {
      name: text(data.name, "name", 100),
      surname: text(data.surname, "surname", 100),
      phone: text(data.phone, "contact number", 40),
      address: text(data.address, "address", 500),
    };
    if (testPayments && role === "customer") {
      // Older or card-free clients still register successfully using the default test card.
      const selected = findTestCard(data.cardId ?? testCards[0].id);
      if (!selected) fail(400, "Choose a valid test payment method.");
      p.cardId = selected.id;
    }
    const id = randomUUID();
    const inserted = await db.run(
      "INSERT INTO users (id,email,password,role,profile) VALUES (?,?,?,?,?) ON CONFLICT (email) DO NOTHING",
      id,
      e,
      passwordHash(data.password),
      role,
      JSON.stringify(p),
    );
    if (!inserted.changes) fail(409, "This email is already registered.");
    return { id, email: e, role, ...p };
  }
  // Bootstrap only a private admin identity; never seed public login credentials.
  try {
    await db.run(
      "DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE email IN ('admin@feasts.test','customer@feasts.test'))",
    );
    const { email: adminEmail, password: adminPassword } = adminCredentials;
    if (adminEmail && adminPassword) {
      const e = email(adminEmail);
      if (retired(e)) throw new Error("Use a private administrator email.");
      const existing = await db.get("SELECT role FROM users WHERE email=?", e);
      if (existing && existing.role !== "admin")
        throw new Error("ADMIN_EMAIL is already registered as a customer.");
      if (!existing)
        await createUser(
          {
            email: e,
            password: adminPassword,
            name: "Restaurant",
            surname: "Admin",
            phone: "Not configured",
            address: "Not configured",
          },
          "admin",
        );
    }
    if (
      databaseUrl &&
      !(await db.get(
        "SELECT 1 FROM users WHERE role='admin' AND email NOT IN ('admin@feasts.test','customer@feasts.test')",
      ))
    )
      throw new Error(
        "Set ADMIN_EMAIL and ADMIN_PASSWORD for the initial admin.",
      );
  } catch (error) {
    await db.close();
    throw error;
  }
  const outbox = startOutbox(db, mailer);
  // Persist rate limits across restarts and multiple server instances.
  async function limited(key, max) {
    const cutoff = Date.now() - 900000;
    await db.run(
      "DELETE FROM auth_limits WHERE window_start<?",
      cutoff - 900000,
    );
    const result = await db.get(
      "INSERT INTO auth_limits (key,window_start,attempts) VALUES (?,?,1) ON CONFLICT (key) DO UPDATE SET attempts=CASE WHEN auth_limits.window_start<? THEN 1 ELSE auth_limits.attempts+1 END,window_start=CASE WHEN auth_limits.window_start<? THEN excluded.window_start ELSE auth_limits.window_start END RETURNING attempts",
      hashToken(key),
      Date.now(),
      cutoff,
      cutoff,
    );
    return Number(result.attempts) > max;
  }
  // Store only the hashed session token with a seven-day expiry.
  async function session(user, conn = db) {
    const token = randomBytes(32).toString("hex");
    await conn.run(
      "INSERT INTO sessions VALUES (?,?,?)",
      hashToken(token),
      user.id,
      Date.now() + 7 * 86400000,
    );
    return { token, user };
  }
  // Equal-cost password verification prevents a fast response for unknown accounts.
  const dummyPassword = passwordHash(randomBytes(32).toString("hex"));
  // Authenticate bearer tokens and enforce administrator permissions when required.
  async function auth(req, admin = false) {
    const t = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!t) fail(401, "Please sign in first.");
    const row = await db.get(
      "SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?",
      hashToken(t),
      Date.now(),
    );
    if (!row || retired(row.email))
      fail(401, "Your session has expired. Please sign in.");
    if (admin && row.role !== "admin") fail(403, "Admin access required.");
    return profile(row);
  }
  const settings = async () =>
    parse((await db.get("SELECT data FROM settings WHERE id=1")).data);
  const menu = async () =>
    (await db.all("SELECT data FROM menu ORDER BY " + db.menuOrder)).map((r) =>
      parse(r.data),
    );
  const orders = async (id) =>
    (id
      ? await db.all(
          "SELECT data FROM orders WHERE user_id=? ORDER BY created DESC",
          id,
        )
      : await db.all("SELECT data FROM orders ORDER BY created DESC")
    ).map((r) => parse(r.data));
  // Indexed lookup supports safe retries without duplicate orders.
  async function findOrderByRequest(userId, requestId) {
    const row = await db.get(
      "SELECT data FROM orders WHERE user_id=? AND " +
        db.orderRequestExpression +
        "=?",
      userId,
      requestId,
    );
    return row ? parse(row.data) : undefined;
  }
  // Validate menu fields, modifier identifiers, selection limits and prices.
  function validateItem(input, id) {
    const groups = Array.isArray(input.groups) ? input.groups : [];
    if (groups.length > 12) fail(400, "Too many option groups.");
    const groupIds = new Set();
    const clean = groups.map((g) => {
      const gid = text(g.id, "group ID", 80);
      if (groupIds.has(gid)) fail(400, "Duplicate option group ID.");
      groupIds.add(gid);
      if (
        !Array.isArray(g.options) ||
        g.options.length < 1 ||
        g.options.length > 20
      )
        fail(400, "Each group needs 1–20 options.");
      const min = integer(g.min, 0, g.options.length, "minimum");
      const max = integer(g.max, Math.max(1, min), g.options.length, "maximum");
      const seen = new Set();
      const options = g.options.map((o) => {
        const oid = text(o.id, "option ID", 80);
        if (seen.has(oid)) fail(400, "Duplicate option ID.");
        seen.add(oid);
        return {
          id: oid,
          name: text(o.name, "option name", 100),
          price: integer(o.price, 0, 1000000, "option price"),
        };
      });
      return {
        id: gid,
        name: text(g.name, "group name", 100),
        min,
        max,
        options,
      };
    });
    const image = text(input.image, "image", 1000);
    if (
      !["burger", "chicken", "pizza", "fries", "brownie", "shake"].includes(
        image,
      ) &&
      !/^https:\/\//i.test(image)
    )
      fail(400, "Use a built-in image or HTTPS image URL.");
    return {
      id,
      name: text(input.name, "food name", 100),
      description: text(input.description, "description", 1000),
      category: text(input.category, "category", 60),
      price: integer(input.price, 1, 10000000, "price"),
      image,
      available: input.available !== false,
      groups: clean,
    };
  }
  // Validate options and calculate prices using current server menu data, never client totals.
  async function priceOrder(lines) {
    if (!Array.isArray(lines) || lines.length < 1 || lines.length > 100)
      fail(400, "Your cart must contain 1–100 items.");
    const current = new Map((await menu()).map((item) => [item.id, item]));
    return lines.map((l) => {
      const item = current.get(l.foodId);
      if (!item) fail(409, "An item is no longer available.");
      if (!item.available) fail(409, item.name + " is unavailable.");
      const qty = integer(l.quantity, 1, 99, "quantity");
      const selections = l.selections || {};
      const chosen = [];
      let unitPrice = item.price;
      if (
        Object.keys(selections).some(
          (k) => !item.groups.some((g) => g.id === k),
        )
      )
        fail(400, "Invalid option group.");
      for (const g of item.groups) {
        const ids = selections[g.id] || [];
        if (
          !Array.isArray(ids) ||
          new Set(ids).size !== ids.length ||
          ids.length < g.min ||
          ids.length > g.max
        )
          fail(400, "Check options for " + g.name + ".");
        for (const id of ids) {
          const o = g.options.find((x) => x.id === id);
          if (!o) fail(400, "Invalid food option.");
          unitPrice += o.price;
          chosen.push({ group: g.name, name: o.name, price: o.price });
        }
      }
      return {
        foodId: item.id,
        name: item.name,
        image: item.image,
        quantity: qty,
        unitPrice,
        options: chosen,
        selections, // Stable option IDs allow precise reordering in the future.
        total: qty * unitPrice,
      };
    });
  }
  // Only orders belonging to the signed-in customer may be favourited or reordered.
  async function ownOrder(userId, orderId) {
    const row = await db.get(
      "SELECT data FROM orders WHERE id=? AND user_id=?",
      orderId,
      userId,
    );
    if (!row) fail(404, "Order not found.");
    return parse(row.data);
  }
  const favouriteIds = async (userId) =>
    new Set(
      (
        await db.all("SELECT order_id FROM favourites WHERE user_id=?", userId)
      ).map((row) => row.order_id),
    );

  // Restore older order snapshots by exact group/option name when IDs were not stored.
  // If an option has changed or disappeared, do not silently substitute another meal.
  async function reorderDraft(order) {
    const current = new Map((await menu()).map((food) => [food.id, food]));
    const draft = order.lines.map((line) => {
      const food = current.get(line.foodId);
      if (!food?.available)
        fail(
          409,
          line.name +
            " is no longer available. Please choose another meal from the menu.",
        );
      let selections = line.selections;
      if (!selections) {
        selections = Object.create(null);
        for (const choice of line.options) {
          const groups = food.groups.filter(
            (group) => group.name === choice.group,
          );
          const options =
            groups.length === 1
              ? groups[0].options.filter(
                  (option) => option.name === choice.name,
                )
              : [];
          if (options.length !== 1)
            fail(
              409,
              "The customisations for " +
                line.name +
                " have changed. Please customise it again from the menu.",
            );
          (selections[groups[0].id] ||= []).push(options[0].id);
        }
      }
      return { food, quantity: line.quantity, selections };
    });
    // Validate the entire draft before returning anything, using current menu prices.
    try {
      await priceOrder(
        draft.map((line) => ({
          foodId: line.food.id,
          quantity: line.quantity,
          selections: line.selections,
        })),
      );
    } catch (error) {
      if (!error.status) throw error;
      fail(
        409,
        "Some saved customisations are no longer available. Please customise the affected meals again from the menu.",
      );
    }
    return draft;
  }
  // Map supported static assets to their HTTP content types.
  const mime = {
    ".html": "text/html",
    ".js": "application/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".png": "image/png",
    ".webp": "image/webp",
    ".ttf": "font/ttf",
    ".woff2": "font/woff2",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
  };
  // Calculate the authoritative order total and reject stale checkout prices.
  async function makeOrder(u, body, requestId) {
    const lines = await priceOrder(body.lines),
      subtotal = lines.reduce((s, l) => s + l.total, 0),
      deliveryFee = (await settings()).deliveryFee;
    if (
      body.expectedTotal !== undefined &&
      body.expectedTotal !== subtotal + deliveryFee
    )
      fail(
        409,
        "The menu price or delivery fee has changed. Return to the cart, edit your meals and try again.",
      );
    // Preserve the validated order snapshot for either payment method.
    const id = randomUUID(),
      created = new Date().toISOString();
    return {
      id,
      requestId,
      created,
      customerId: u.id,
      customerName: u.name + " " + u.surname,
      customerEmail: u.email,
      phone: u.phone,
      address: text(body.address, "delivery address", 500),
      lines,
      subtotal,
      deliveryFee,
      total: subtotal + deliveryFee,
      status: "Pending",
    };
  }
  // Connect the payment service to order creation and transactional email delivery.
  const payments = createPaymentService({
    db,
    paystack,
    makeOrder,
    mailer,
    outbox,
  });
  // Handle API requests, application assets and public downloads.
  const server = http.createServer(async (req, res) => {
    const send = (status, data) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    try {
      const url = new URL(req.url, "http://localhost");
      const p = url.pathname;
      const method = req.method;
      // Configure cross-origin access and common response security headers.
      const allowed = process.env.ALLOWED_ORIGIN || "*";
      res.setHeader("Access-Control-Allow-Origin", allowed);
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization",
      );
      res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, HEAD, POST, PUT, DELETE, OPTIONS",
      );
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      if (method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
      }
      // Serve only the approved APK filename. Stream large releases rather than buffering them.
      if (p.startsWith("/downloads/")) {
        if (p !== "/downloads/feasts-at-k.apk") {
          return send(404, { error: "Download not found." });
        }
        if (method !== "GET" && method !== "HEAD") {
          res.setHeader("Allow", "GET, HEAD");
          return send(405, { error: "Method not allowed." });
        }
        const file = resolve(downloadDir, "feasts-at-k.apk");
        const info = statSync(file, { throwIfNoEntry: false });
        if (!info?.isFile()) {
          return send(404, {
            error: "The Android app is not available for download yet.",
          });
        }
        res.writeHead(200, {
          "Content-Type": "application/vnd.android.package-archive",
          "Content-Disposition": 'attachment; filename="feasts-at-k.apk"',
          "Content-Length": info.size,
          "Cache-Control": "no-cache",
        });
        if (method === "HEAD") return res.end();
        const stream = createReadStream(file);
        stream.on("error", (error) => res.destroy(error));
        res.on("close", () => stream.destroy());
        return stream.pipe(res);
      }
      if (!p.startsWith("/api/")) {
        // Each application has its own static bundle and asset namespace.
        const isAdmin = p === "/admin" || p.startsWith("/admin/");
        const base = resolve(root, isAdmin ? "admin/dist" : "client/dist");
        const relativePath = isAdmin ? p.slice(6) || "/" : p;
        let file = resolve(base, "." + decodeURIComponent(relativePath));
        if (file !== base && !file.startsWith(base + sep))
          fail(403, "Forbidden.");
        if (!existsSync(file) || !statSync(file).isFile())
          file = resolve(base, "index.html");
        if (!existsSync(file))
          return send(404, { error: "Build the web app with npm run build." });
        res.writeHead(200, {
          "Content-Type": mime[extname(file)] || "application/octet-stream",
        });
        return res.end(readFileSync(file));
      }
      // Paystack signs the exact raw bytes; verify before parsing any webhook.
      if (p === "/api/paystack/webhook" && method === "POST") {
        if (!paystack) fail(503, "Card payments are not configured.");
        let size = 0;
        const chunks = [];
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 250000) fail(413, "Request too large.");
          chunks.push(chunk);
        }
        const raw = Buffer.concat(chunks);
        if (!paystack.validWebhook(raw, req.headers))
          fail(401, "Invalid webhook signature.");
        let event;
        try {
          event = JSON.parse(raw.toString("utf8"));
        } catch {
          fail(400, "Invalid webhook.");
        }
        if (
          event?.event === "charge.success" &&
          (await payments.has(event.data?.reference))
        )
          await payments.verify(event.data.reference);
        return send(200, { received: true });
      }
      // The return URL is not trusted as evidence of payment. Verification happens on the server.
      if (p === "/api/paystack/callback" && method === "GET") {
        const reference = url.searchParams.get("reference");
        if (await payments.has(reference)) {
          try {
            await payments.verify(reference);
          } catch {
            /* Customer can retry verification. */
          }
        }
        res.writeHead(302, {
          Location:
            "/payment-return?reference=" + encodeURIComponent(reference || ""),
          "Cache-Control": "no-store",
        });
        return res.end();
      }
      // Parse bounded JSON request bodies before dispatching API routes.
      let body = {};
      if (["POST", "PUT"].includes(method)) {
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 250000) fail(413, "Request too large.");
        }
        try {
          body = JSON.parse(raw || "{}");
        } catch {
          fail(400, "Invalid JSON.");
        }
        if (!body || typeof body !== "object" || Array.isArray(body))
          fail(400, "Invalid request.");
      }
      // Check database connectivity for deployment health monitoring.
      if (p === "/api/health") {
        await db.get("SELECT 1 AS alive");
        return send(200, { ok: true });
      }
      // Expose available meals, restaurant settings and configured payment options.
      if (p === "/api/catalog" && method === "GET")
        return send(200, {
          menu: (await menu()).filter((i) => i.available),
          restaurant: await settings(),
          ...(testPayments ? { cards: testCards } : {}),
          ...(paystack ? { paystack: { mode: paystack.mode } } : {}),
        });
      if (p === "/api/register" && method === "POST")
        return send(201, await session(await createUser(body)));
      // Apply account and IP rate limits before verifying credentials.
      if (p === "/api/login" && method === "POST") {
        const e = email(body.email);
        if (
          (await limited("login-ip:" + req.socket.remoteAddress, 200)) ||
          (await limited("login-account:" + e, 20))
        )
          fail(
            429,
            "Too many sign-in attempts. Please try again in a few minutes.",
          );
        // Lock the account during sign-in so a simultaneous reset cannot leave an old session active.
        const result = await db.transaction(async (tx) => {
          const row = await tx.get(
            "SELECT * FROM users WHERE email=?" +
              (tx.kind === "postgresql" ? " FOR UPDATE" : ""),
            e,
          );
          const valid = verifyPassword(
            body.password,
            row?.password || dummyPassword,
          );
          if (!row || retired(e) || !valid)
            fail(401, "Incorrect email or password.");
          return session(profile(row), tx);
        });
        return send(200, result);
      }
      // Issue expiring recovery tokens without exposing account existence.
      if (p === "/api/forgot-password" && method === "POST") {
        const e = email(body.email);
        if (!mailer)
          fail(
            503,
            "Password reset email is currently unavailable. Please try again later.",
          );
        const started = Date.now();
        const ipLimited = await limited(
          "forgot-ip:" + req.socket.remoteAddress,
          50,
        );
        const accountLimited = await limited("forgot-email:" + e, 3);
        if (!ipLimited && !accountLimited && !retired(e)) {
          const row = await db.get("SELECT id FROM users WHERE email=?", e);
          if (row) {
            const raw = randomBytes(32).toString("hex");
            await db.run(
              "INSERT INTO password_resets (user_id,token_hash,expires) VALUES (?,?,?) ON CONFLICT (user_id) DO UPDATE SET token_hash=excluded.token_hash,expires=excluded.expires",
              row.id,
              hashToken(raw),
              Date.now() + 1800000,
            );
            const link = new URL("/reset-password", mailer.publicUrl);
            link.searchParams.set("token", raw);
            // Do not persist raw reset links or reveal whether an account exists.
            Promise.resolve()
              .then(() =>
                mailer.send(
                  resetMessage(e, link.href),
                  "reset-" + randomUUID(),
                ),
              )
              .catch(() =>
                console.error("Password reset email delivery failed."),
              );
          }
        }
        await new Promise((resolve) =>
          setTimeout(resolve, Math.max(0, 350 - (Date.now() - started))),
        );
        return send(200, { message: genericReset });
      }
      // Validate recovery requests before performing the atomic password update.
      if (p === "/api/reset-password" && method === "POST") {
        if (await limited("reset-ip:" + req.socket.remoteAddress, 50))
          fail(429, "Too many attempts. Please try again later.");
        if (
          typeof body.token !== "string" ||
          !/^[a-f0-9]{64}$/.test(body.token)
        )
          fail(
            400,
            "This reset link is invalid or expired. Request a new one.",
          );
        const hashed = passwordHash(body.password);
        await db.transaction(async (tx) => {
          // Atomically consume the token, change the password and invalidate every session.
          const reset = await tx.get(
            "DELETE FROM password_resets WHERE token_hash=? AND expires>? RETURNING user_id",
            hashToken(body.token),
            Date.now(),
          );
          if (!reset)
            fail(
              400,
              "This reset link is invalid or expired. Request a new one.",
            );
          const row = await tx.get(
            "SELECT email FROM users WHERE id=?",
            reset.user_id,
          );
          if (!row || retired(row.email))
            fail(400, "This reset link is invalid or expired.");
          await tx.run(
            "UPDATE users SET password=? WHERE id=?",
            hashed,
            reset.user_id,
          );
          await tx.run("DELETE FROM sessions WHERE user_id=?", reset.user_id);
          await queueEmail(
            tx,
            "password-changed-" + randomUUID(),
            changedMessage(row.email),
          );
        });
        outbox.flush();
        return send(200, { ok: true });
      }
      // Revoke the authenticated session on logout.
      if (p === "/api/logout" && method === "POST") {
        await auth(req);
        await db.run(
          "DELETE FROM sessions WHERE token=?",
          hashToken(req.headers.authorization.slice(7)),
        );
        return send(200, { ok: true });
      }
      if (p === "/api/profile") {
        const u = await auth(req);
        if (method === "GET") return send(200, u);
        if (method === "PUT") {
          // Email is the immutable account identifier, including for direct API calls.
          if (body.email !== undefined && email(body.email) !== u.email)
            fail(400, "Email cannot be changed.");
          const next = {
            name: text(body.name, "name", 100),
            surname: text(body.surname, "surname", 100),
            phone: text(body.phone, "contact number", 40),
            address: text(body.address, "address", 500),
            ...(testPayments && u.role === "customer"
              ? { cardId: u.cardId }
              : {}),
          };
          await db.run(
            "UPDATE users SET profile=? WHERE id=?",
            JSON.stringify(next),
            u.id,
          );
          return send(200, { id: u.id, email: u.email, role: u.role, ...next });
        }
      }
      // Restrict payment initialisation and verification to authenticated customers.
      if (p.startsWith("/api/paystack/")) {
        const u = await auth(req);
        if (u.role !== "customer") fail(403, "Customer access required.");
        if (p === "/api/paystack/pending" && method === "GET")
          return send(200, await payments.pending(u.id));
        if (p === "/api/paystack/initialize" && method === "POST")
          return send(
            200,
            await payments.initialize(
              u,
              body,
              text(body.requestId, "order request ID", 100),
            ),
          );
        if (p === "/api/paystack/verify" && method === "POST")
          return send(200, await payments.verify(body.reference, u.id));
      }
      // Retrieve customer order history or process a new checkout request.
      if (p === "/api/orders") {
        const u = await auth(req);
        if (method === "GET") {
          const saved = await favouriteIds(u.id);
          return send(
            200,
            (await orders(u.id)).map((order) => ({
              ...order,
              favourite: saved.has(order.id),
            })),
          );
        }
        if (method === "POST") {
          if (u.role !== "customer")
            fail(403, "Use a customer account to place an order.");
          const requestId = text(body.requestId, "order request ID", 100);
          const prev = await findOrderByRequest(u.id, requestId);
          if (prev) return send(200, prev);
          // Only approved sandbox IDs are accepted, and only in explicitly enabled test mode.
          const method = body.paymentMethod;
          let testCard;
          if (method === "test-card") {
            if (!testPayments) fail(400, "Test payments are unavailable.");
            testCard = findTestCard(body.cardId);
            if (!testCard) fail(400, "Choose a valid test payment method.");
            if (testCard.id === "test-decline")
              fail(402, "Test payment declined. Choose another test card.");
          } else if (method !== "cash-on-delivery") {
            fail(400, "Choose an available payment method.");
          }
          const order = {
            ...(await makeOrder(u, body, requestId)),
            payment: testCard
              ? {
                  mode: "test-card",
                  status: "Paid (test)",
                  reference: undefined,
                  brand: testCard.brand,
                  last4: testCard.last4,
                }
              : {
                  mode: "cash-on-delivery",
                  status: "Due on delivery",
                  reference: undefined,
                },
          };
          const { id, created } = order;
          order.payment.reference = id;
          // Coordinate checkout with pending card payments and persist the receipt atomically.
          const inserted = await db.transaction(async (tx) => {
            await lockCustomer(tx, u.id);
            if (
              await tx.get(
                "SELECT reference FROM payment_intents WHERE user_id=? AND request_id=?",
                u.id,
                requestId,
              )
            )
              fail(
                409,
                "Start a new checkout after resolving your card payment.",
              );
            if (await activePayment(tx, u.id))
              fail(
                409,
                "Resolve your pending card payment before placing another order.",
              );
            const result = await tx.run(
              "INSERT INTO orders (id,user_id,created,data) VALUES (?,?,?,?) ON CONFLICT DO NOTHING",
              id,
              u.id,
              created,
              JSON.stringify(order),
            );
            if (result.changes)
              await queueEmail(
                tx,
                "order-" + id,
                orderMessage(order, mailer?.publicUrl),
              );
            return result;
          });
          if (!inserted.changes) {
            const existing = await findOrderByRequest(u.id, requestId);
            if (existing) return send(200, existing);
            fail(409, "Order could not be saved. Please retry.");
          }
          outbox.flush();
          return send(201, order);
        }
      }
      // Manage private favourites and reconstruct reorder drafts from saved orders.
      if (p === "/api/favourites" || p.startsWith("/api/favourites/")) {
        const u = await auth(req);
        if (u.role !== "customer") fail(403, "Customer access required.");
        if (p === "/api/favourites" && method === "GET") {
          const rows = await db.all(
            "SELECT o.data FROM favourites f JOIN orders o ON o.id=f.order_id AND o.user_id=f.user_id WHERE f.user_id=? ORDER BY f.created DESC, f.order_id",
            u.id,
          );
          return send(
            200,
            rows.map((row) => ({ ...parse(row.data), favourite: true })),
          );
        }
        const match = p.match(/^\/api\/favourites\/([^/]+)(\/reorder)?$/);
        if (match) {
          const order = await ownOrder(u.id, match[1]);
          if (match[2] && method === "POST") {
            if (!(await favouriteIds(u.id)).has(order.id))
              fail(404, "Favourite not found.");
            return send(200, await reorderDraft(order));
          }
          if (!match[2] && method === "PUT") {
            // Composite primary key makes repeated saves safe and duplicate-free.
            await db.run(
              "INSERT INTO favourites (user_id,order_id,created) VALUES (?,?,?) ON CONFLICT (user_id,order_id) DO NOTHING",
              u.id,
              order.id,
              new Date().toISOString(),
            );
            return send(200, { favourite: true });
          }
          if (!match[2] && method === "DELETE") {
            await db.run(
              "DELETE FROM favourites WHERE user_id=? AND order_id=?",
              u.id,
              order.id,
            );
            return send(200, { favourite: false });
          }
        }
      }
      // Protect restaurant management endpoints with server-side role validation.
      if (p.startsWith("/api/admin/")) {
        await auth(req, true);
        if (p === "/api/admin/menu") {
          if (method === "GET") return send(200, await menu());
          if (method === "POST") {
            const item = validateItem(body, randomUUID());
            await db.run(
              "INSERT INTO menu (id,data) VALUES (?,?)",
              item.id,
              JSON.stringify(item),
            );
            return send(201, item);
          }
        }
        // Handle updates and deletion of individual menu items.
        const m = p.match(/^\/api\/admin\/menu\/([^/]+)$/);
        if (m) {
          if (!(await db.get("SELECT 1 FROM menu WHERE id=?", m[1])))
            fail(404, "Food item not found.");
          if (method === "PUT") {
            const item = validateItem(body, m[1]);
            await db.run(
              "UPDATE menu SET data=? WHERE id=?",
              JSON.stringify(item),
              m[1],
            );
            return send(200, item);
          }
          if (method === "DELETE") {
            await db.run("DELETE FROM menu WHERE id=?", m[1]);
            return send(200, { ok: true });
          }
        }
        if (p === "/api/admin/orders" && method === "GET")
          return send(200, (await orders()).filter(visibleOrder));
        // Apply order status and cash collection changes inside a transaction.
        const o = p.match(/^\/api\/admin\/orders\/([^/]+)(\/payment)?$/);
        if (o && method === "PUT") {
          const order = await db.transaction(async (tx) => {
            const row = await tx.get(
              "SELECT data FROM orders WHERE id=?" +
                (tx.kind === "postgresql" ? " FOR UPDATE" : ""),
              o[1],
            );
            if (!row || !visibleOrder(parse(row.data)))
              fail(404, "Order not found.");
            const order = parse(row.data);
            // Allow cash collection confirmation only for delivered cash orders.
            if (o[2]) {
              if (
                body.paid !== true ||
                order.status !== "Delivered" ||
                order.payment.mode !== "cash-on-delivery"
              )
                fail(
                  400,
                  "Confirm payment only after cash is received for a delivered order.",
                );
              order.payment.status = "Paid";
              order.payment.paidAt ||= new Date().toISOString();
            } else {
              if (!statuses.includes(body.status)) fail(400, "Invalid status.");
              if (
                order.payment.mode === "cash-on-delivery" &&
                order.payment.status === "Paid" &&
                body.status !== "Delivered"
              )
                fail(
                  409,
                  "A paid delivery cannot be changed to another status.",
                );
              if (
                order.payment.mode === "paystack-live" &&
                order.payment.status === "Paid" &&
                body.status === "Cancelled"
              )
                fail(
                  409,
                  "Refund the Paystack payment before cancelling a paid card order.",
                );
              // Record the delivery date once; changing status removes it until delivery is completed again.
              if (body.status === "Delivered") {
                if (order.status !== "Delivered" || !order.deliveredAt)
                  order.deliveredAt = new Date().toISOString();
              } else {
                delete order.deliveredAt;
              }
              order.status = body.status;
            }
            await tx.run(
              "UPDATE orders SET data=? WHERE id=?",
              JSON.stringify(order),
              o[1],
            );
            return order;
          });
          return send(200, order);
        }
        // Validate and persist restaurant information and delivery fees.
        if (p === "/api/admin/restaurant" && method === "PUT") {
          const next = {
            name: text(body.name, "restaurant name", 100),
            tagline: text(body.tagline, "tagline", 150),
            description: text(body.description, "description", 1000),
            address: text(body.address, "address", 500),
            phone: String(body.phone || "").slice(0, 40),
            email: String(body.email || "").slice(0, 150),
            hours: text(body.hours, "hours", 150),
            deliveryFee: integer(body.deliveryFee, 0, 100000, "delivery fee"),
          };
          await db.run(
            "UPDATE settings SET data=? WHERE id=1",
            JSON.stringify(next),
          );
          return send(200, next);
        }
      }
      return send(404, { error: "Not found." });
    } catch (e) {
      if (!e.status) console.error(e);
      return send(e.status || 500, {
        error: e.status ? e.message : "Something went wrong. Please try again.",
      });
    }
  });
  // Stop the email worker before releasing database resources.
  server.on("close", () =>
    outbox
      .stop()
      .then(() => db.close())
      .catch(() => console.error("Database close failed.")),
  );
  return server;
}
// Start the HTTP listener only when this module is executed directly.
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const port = Number(process.env.PORT || 3000);
  const server = await createServer();
  server.listen(port, "0.0.0.0", () =>
    console.log("Feasts at K running at http://localhost:" + port),
  );
  process.on("SIGTERM", () => server.close());
}
