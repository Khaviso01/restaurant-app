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
import { createGoogleOAuth } from "./google-oauth.mjs";
import { IMAGE_ROUTE, MAX_MENU_BODY_BYTES, decodeMenuImage, storeMenuImage } from "./menu-images.mjs";
import {
  activePayment,
  createPaymentService,
  lockCustomer,
} from "./payment-service.mjs";
import { createPaystack } from "./paystack.mjs";
import { restaurant, seedMenu } from "./seed.mjs";
import { findTestCard, testCards } from "./test-payments.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Hash opaque session and reset tokens before writing them to persistent storage.
const hashToken = (token) => createHash("sha256").update(token).digest("hex");
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};
// Normalize required text fields and reject values exceeding their allowed length.
const text = (value, name, max = 300) => {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    fail(400, "Enter a valid " + name + ".");
  return value.trim();
};
// Use a lowercase email address as the unique account identifier.
const email = (value) => {
  const result = text(value, "email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result))
    fail(400, "Enter a valid email address.");
  return result;
};
// Validate amounts and quantities as bounded integers rather than floating-point input.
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
// Compare derived password hashes without revealing differences through comparison timing.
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
  google = createGoogleOAuth(),
  mailer = createMailer(),
  adminCredentials = {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  },
  downloadDir = resolve(root, "downloads"),
} = {}) {
  // Fail startup when production requires a database or email provider that is missing.
  if (!databaseUrl && !dbPath && process.env.REQUIRE_DATABASE_URL === "true")
    throw new Error("DATABASE_URL is required for hosted deployments.");
  if (process.env.REQUIRE_EMAIL === "true" && !mailer)
    throw new Error(
      "Set RESEND_API_KEY and EMAIL_FROM to enable transactional email.",
    );
  // Open the configured database before exposing any HTTP endpoints.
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
  // Decide whether sandbox payment records should be visible under the current gateway configuration.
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
  // Remove internal profile fields and expose only the card metadata supported by this mode.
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
  // Validate account input before inserting the user record.
  async function createUser(data, role = "customer", conn = db) {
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
    // Use a unique account ID and let the database enforce email uniqueness.
    const id = randomUUID();
    const inserted = await conn.run(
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
    // Read administrator credentials from environment configuration instead of the customer form.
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
    // Verify that a usable administrator account exists when required by configuration.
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
    // Reset the rate-limit window after fifteen minutes.
    const cutoff = Date.now() - 900000;
    await db.run(
      "DELETE FROM auth_limits WHERE window_start<?",
      cutoff - 900000,
    );
    // Atomically increment the attempt counter across server processes.
    const result = await db.get(
      "INSERT INTO auth_limits (key,window_start,attempts) VALUES (?,?,1) ON CONFLICT (key) DO UPDATE SET attempts=CASE WHEN auth_limits.window_start<? THEN 1 ELSE auth_limits.attempts+1 END,window_start=CASE WHEN auth_limits.window_start<? THEN excluded.window_start ELSE auth_limits.window_start END RETURNING attempts",
      hashToken(key),
      Date.now(),
      cutoff,
      cutoff,
    );
    return Number(result.attempts) > max;
  }
  // Return a session token to the caller and store its hash in the database.
  async function session(user, conn = db) {
    // Create a fresh bearer token and retain only its hash with an expiry.
    const token = randomBytes(32).toString("hex");
    await conn.run(
      "INSERT INTO sessions VALUES (?,?,?)",
      hashToken(token),
      user.id,
      Date.now() + 7 * 86400000,
    );
    return { token, user };
  }
  // Complete sign-in using a server-verified Google subject, not email alone.
  async function completeGoogle(body, req) {
    const flow = await google.read(db, body.state, body.secret, body.receipt);
    if (["pending", "exchanging"].includes(flow.status)) return { status: "pending" };
    if (flow.status !== "ready") return { status: "failed" };
    const identity = parse(flow.identity);
    const e = email(identity.email);
    if (retired(e)) fail(403, "This account cannot use Google sign-in.");
    if (typeof body.password === "string" &&
      ((await limited("google-link-email:" + e, 10)) ||
        (await limited("google-link-ip:" + req.socket.remoteAddress, 100))))
      fail(429, "Too many attempts. Please try again later.");
    return db.transaction(async (tx) => {
      const linked = await tx.get(
        "SELECT u.* FROM google_identities g JOIN users u ON u.id=g.user_id WHERE g.subject=?",
        identity.sub,
      );
      let user, created = false;
      if (linked) {
        if (linked.role !== "customer" || retired(linked.email))
          fail(403, "This account cannot use Google sign-in.");
        user = profile(linked);
      } else {
        const existing = await tx.get(
          "SELECT * FROM users WHERE email=?" + (tx.kind === "postgresql" ? " FOR UPDATE" : ""),
          e,
        );
        if (existing) {
          if (existing.role !== "customer" || await tx.get("SELECT 1 FROM google_identities WHERE user_id=?", existing.id))
            fail(403, "Use the original sign-in method for this account.");
          // Require proof of the existing account password before connecting Google.
          if (body.password === undefined) return { status: "link_required", email: e };
          if (!verifyPassword(body.password, existing.password))
            fail(401, "Incorrect password for your existing account.");
          user = profile(existing);
        } else {
          if (!body.profile) return { status: "profile_required", identity: { name: identity.name, surname: identity.surname, email: e } };
          // Google does not supply a delivery address or contact number.
          user = await createUser({
            ...body.profile, email: e, password: randomBytes(32).toString("hex"),
          }, "customer", tx);
          created = true;
        }
        const inserted = await tx.run(
          "INSERT INTO google_identities (subject,user_id) VALUES (?,?) ON CONFLICT DO NOTHING",
          identity.sub, user.id,
        );
        if (!inserted.changes) fail(409, "Account connection changed. Start Google sign-in again.");
      }
      await google.consume(tx, flow);
      return { status: "complete", created, ...await session(user, tx) };
    });
  }
  // Equal-cost password verification prevents a fast response for unknown accounts.
  const dummyPassword = passwordHash(randomBytes(32).toString("hex"));
  // Validate the bearer token and enforce the required role for protected routes.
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
  // Keep restaurant settings, menu and order queries behind reusable helpers.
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
  // Validate administrative menu input before accepting new or edited food items.
  function validateItem(input, id) {
    const groups = Array.isArray(input.groups) ? input.groups : [];
    if (groups.length > 12) fail(400, "Too many option groups.");
    // Reject duplicate modifier group IDs and enforce allowed selection counts.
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
      // Require unique option identifiers within each modifier group.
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
    // Restrict meal images to supported local identifiers or approved URL formats.
    const image = text(input.image, "image", 1000);
    if (
      !["burger", "chicken", "pizza", "fries", "brownie", "shake"].includes(
        image,
      ) &&
      !/^https:\/\//i.test(image) && !IMAGE_ROUTE.test(image)
    )
      fail(400, "Choose a valid food image.");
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
  // Save the image and menu item atomically; failed edits never leave orphan uploads.
  async function saveMenuItem(body, id, update = false) {
    const uploaded = body.imageUpload === undefined ? null : decodeMenuImage(body.imageUpload);
    const item = validateItem({ ...body, image: uploaded?.path || body.image }, id);
    return db.transaction(async (tx) => {
      if (uploaded) {
        await storeMenuImage(tx, uploaded);
      } else {
        const imageId = IMAGE_ROUTE.exec(item.image)?.[1];
        if (imageId && !(await tx.get("SELECT 1 FROM menu_images WHERE id=?", imageId)))
          fail(400, "Food image not found. Choose the image again.");
      }
      if (update) {
        const result = await tx.run("UPDATE menu SET data=? WHERE id=?", JSON.stringify(item), id);
        if (!result.changes) fail(404, "Food item not found.");
      } else {
        await tx.run("INSERT INTO menu (id,data) VALUES (?,?)", id, JSON.stringify(item));
      }
      // Keep previous immutable photos for historical orders and favourites.
      return item;
    });
  }
  // Validate options and calculate prices using current server menu data, never client totals.
  async function priceOrder(lines) {
    if (!Array.isArray(lines) || lines.length < 1 || lines.length > 100)
      fail(400, "Your cart must contain 1–100 items.");
    // Index the current menu by ID so cart items can be validated efficiently.
    const current = new Map((await menu()).map((item) => [item.id, item]));
    return lines.map((l) => {
      const item = current.get(l.foodId);
      if (!item) fail(409, "An item is no longer available.");
      if (!item.available) fail(409, item.name + " is unavailable.");
      // Start with the current base price and calculate every selected extra on the server.
      const qty = integer(l.quantity, 1, 99, "quantity");
      const selections = l.selections || {};
      const chosen = [];
      let unitPrice = item.price;
      // Reject modifier selections for groups that are not part of the chosen meal.
      if (
        Object.keys(selections).some(
          (k) => !item.groups.some((g) => g.id === k),
        )
      )
        fail(400, "Invalid option group.");
      // Check each group's minimum, maximum and duplicate selection rules.
      for (const g of item.groups) {
        const ids = selections[g.id] || [];
        if (
          !Array.isArray(ids) ||
          new Set(ids).size !== ids.length ||
          ids.length < g.min ||
          ids.length > g.max
        )
          fail(400, "Check options for " + g.name + ".");
        // Reject unknown options and accumulate the valid extras into the unit price.
        for (const id of ids) {
          const o = g.options.find((x) => x.id === id);
          if (!o) fail(400, "Invalid food option.");
          unitPrice += o.price;
          chosen.push({ group: g.name, name: o.name, price: o.price });
        }
      }
      // Store a snapshot of the selected item, options and quantity for the receipt.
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
  // Return saved order IDs as a set for efficient favourite lookups.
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
      // Recover selections from older order snapshots when original IDs are unavailable.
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
  // Map supported file extensions to their web response content types.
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
  // Build the order using the current catalogue and authenticated customer.
  async function makeOrder(u, body, requestId) {
    // Calculate the final total from validated items and the restaurant's current delivery fee.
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
  // Share the order builder, database and email queue with the Paystack service.
  const payments = createPaymentService({
    db,
    paystack,
    makeOrder,
    mailer,
    outbox,
  });
  const server = http.createServer(async (req, res) => {
    // Centralise JSON responses so API errors and successful results use the same format.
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
      // Configure allowed browser origins and response security headers.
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
      // Respond to browser preflight requests before routing the API call.
      if (method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
      }
      // Public menu photos are served directly from persistent storage, not the deployment filesystem.
      if (p.startsWith("/api/menu-images/")) {
        if (method !== "GET" && method !== "HEAD") {
          res.setHeader("Allow", "GET, HEAD");
          return send(405, { error: "Method not allowed." });
        }
        const id = IMAGE_ROUTE.exec(p)?.[1];
        const image = id && await db.get("SELECT mime,bytes FROM menu_images WHERE id=?", id);
        if (!image) return send(404, { error: "Food image not found." });
        const bytes = Buffer.from(image.bytes);
        res.writeHead(200, {
          "Content-Type": image.mime,
          "Content-Length": bytes.length,
          "Cache-Control": "public, max-age=31536000, immutable",
        });
        return res.end(method === "HEAD" ? undefined : bytes);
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
        // Confirm that the approved Android installer exists before starting a download.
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
        // Return only headers for HEAD requests; stream the file for actual downloads.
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
        // Resolve the requested path within the correct static export directory.
        let file = resolve(base, "." + decodeURIComponent(relativePath));
        if (file !== base && !file.startsWith(base + sep))
          fail(403, "Forbidden.");
        // Fall back to the application entry point for client-side navigation.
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
        // Read bounded raw webhook bytes before validating the supplied signature.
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
        // Parse the event only after signature verification has succeeded.
        let event;
        try {
          event = JSON.parse(raw.toString("utf8"));
        } catch {
          fail(400, "Invalid webhook.");
        }
        // Process successful charge events by independently verifying the reference.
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
      // Return to a fixed origin or installed-app link; never put a session token in the URL.
      if (p === "/api/auth/google/callback" && method === "GET") {
        if (!google) fail(503, "Google sign-in is not configured.");
        const { platform, receipt } = await google.callback(db, url.searchParams);
        if (platform === "web") {
          res.writeHead(302, { Location: google.webReturn + "?receipt=" + receipt, "Cache-Control": "no-store" });
          return res.end();
        }
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
          "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
        });
        return res.end('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Feasts at K · Google sign-in</title><body style="margin:0;background:#f2f0eb;color:#121212;font:16px system-ui;min-height:100vh;display:grid;place-items:center"><main style="padding:32px;max-width:400px;text-align:center"><h1>Return to Feasts at K</h1><p>Continue in the app to finish signing in.</p><a style="display:block;padding:16px;border-radius:999px;background:#121212;color:white;text-decoration:none" href="feastsatk://google-return?receipt=' + receipt + '">Open Feasts at K</a></main></body></html>');
      }
      // Authenticate menu writes before allowing the higher, image-specific body limit.
      const menuWrite =
        (method === "POST" && p === "/api/admin/menu") ||
        (method === "PUT" && /^\/api\/admin\/menu\/[^/]+$/.test(p));
      if (menuWrite) await auth(req, true);
      // Keep the original limit for every other API route and count actual received bytes.
      let body = {};
      if (["POST", "PUT"].includes(method)) {
        const limit = menuWrite ? MAX_MENU_BODY_BYTES : 250000;
        if (Number(req.headers["content-length"]) > limit) {
          req.resume();
          fail(413, "Request too large.");
        }
        const chunks = [];
        let size = 0;
        for await (const chunk of req.iterator({ destroyOnReturn: false })) {
          size += chunk.length;
          if (size > limit) {
            req.resume();
            fail(413, "Request too large.");
          }
          chunks.push(chunk);
        }
        try {
          body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
        } catch {
          fail(400, "Invalid JSON.");
        }
        if (!body || typeof body !== "object" || Array.isArray(body))
          fail(400, "Invalid request.");
      }
      // Check database connectivity through the health endpoint.
      if (p === "/api/health") {
        await db.get("SELECT 1 AS alive");
        return send(200, { ok: true });
      }
      // Expose only available meals and public checkout configuration to browsing users.
      if (p === "/api/catalog" && method === "GET")
        return send(200, {
          menu: (await menu()).filter((i) => i.available),
          restaurant: await settings(),
          googleAuth: Boolean(google),
          ...(testPayments ? { cards: testCards } : {}),
          ...(paystack ? { paystack: { mode: paystack.mode } } : {}),
        });
      if (method === "POST" && p === "/api/auth/google/start") {
        if (!google) fail(503, "Google sign-in is not configured.");
        if (await limited("google-start-ip:" + req.socket.remoteAddress, 200))
          fail(429, "Too many sign-in attempts. Please try again later.");
        return send(200, await google.start(db, body.platform));
      }
      if (method === "POST" && p === "/api/auth/google/complete") {
        if (!google) fail(503, "Google sign-in is not configured.");
        return send(200, await completeGoogle(body, req));
      }
      // Create a customer and session together for the registration response.
      if (p === "/api/register" && method === "POST")
        return send(201, await session(await createUser(body)));
      if (p === "/api/login" && method === "POST") {
        // Rate-limit sign-in attempts by both IP address and normalized email.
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
      // Always return a generic recovery response to avoid account enumeration.
      if (p === "/api/forgot-password" && method === "POST") {
        const e = email(body.email);
        // Require the mail provider and limit recovery requests by account and IP.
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
          // Replace any earlier reset token with a new hashed token that expires in thirty minutes.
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
        // Apply a minimum response delay to make account discovery less predictable.
        await new Promise((resolve) =>
          setTimeout(resolve, Math.max(0, 350 - (Date.now() - started))),
        );
        return send(200, { message: genericReset });
      }
      // Validate the reset request and reject malformed tokens before accessing the database.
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
        // Hash the new password before consuming the recovery token.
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
          // Invalidate every existing bearer session after the password has changed.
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
      // Revoke the current session on the server rather than only clearing client storage.
      if (p === "/api/logout" && method === "POST") {
        await auth(req);
        await db.run(
          "DELETE FROM sessions WHERE token=?",
          hashToken(req.headers.authorization.slice(7)),
        );
        return send(200, { ok: true });
      }
      // Return profile details or validate changes for the authenticated account.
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
      // Restrict payment initialization, recovery and verification to customer accounts.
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
      if (p === "/api/orders") {
        const u = await auth(req);
        if (method === "GET") {
          // Read only the signed-in user's order history and attach favourite state.
          const saved = await favouriteIds(u.id);
          return send(
            200,
            (await orders(u.id)).map((order) => ({
              ...order,
              favourite: saved.has(order.id),
            })),
          );
        }
        // Reuse an existing order when a checkout retries the same request ID.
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
          // Build a payment snapshot describing cash or the approved sandbox instrument.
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
          const inserted = await db.transaction(async (tx) => {
            // Serialize checkout submission against pending Paystack reservations.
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
            // Insert the order and queue its receipt in the same database transaction.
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
          // Recover a previously submitted order if a duplicate request conflicts.
          if (!inserted.changes) {
            const existing = await findOrderByRequest(u.id, requestId);
            if (existing) return send(200, existing);
            fail(409, "Order could not be saved. Please retry.");
          }
          outbox.flush();
          return send(201, order);
        }
      }
      // Keep favourite reads, updates and reorders scoped to the customer's account.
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
          // Check ownership before exposing or modifying a saved order.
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
          // Remove the favourite relationship without deleting the original order.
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
      // Every administrative route requires an administrator session.
      if (p.startsWith("/api/admin/")) {
        if (!menuWrite) await auth(req, true);
        if (p === "/api/admin/menu") {
          if (method === "GET") return send(200, await menu());
          if (method === "POST") {
            const item = await saveMenuItem(body, randomUUID());
            return send(201, item);
          }
        }
        const m = p.match(/^\/api\/admin\/menu\/([^/]+)$/);
        if (m) {
          // Check the food still exists before updating or deleting it.
          if (!(await db.get("SELECT 1 FROM menu WHERE id=?", m[1])))
            fail(404, "Food item not found.");
          if (method === "PUT") {
            const item = await saveMenuItem(body, m[1], true);
            return send(200, item);
          }
          if (method === "DELETE") {
            await db.run("DELETE FROM menu WHERE id=?", m[1]);
            return send(200, { ok: true });
          }
        }
        // Filter administrative order history according to the active payment environment.
        if (p === "/api/admin/orders" && method === "GET")
          return send(200, (await orders()).filter(visibleOrder));
        const o = p.match(/^\/api\/admin\/orders\/([^/]+)(\/payment)?$/);
        if (o && method === "PUT") {
          // Lock the order record before updating delivery or payment state.
          const order = await db.transaction(async (tx) => {
            const row = await tx.get(
              "SELECT data FROM orders WHERE id=?" +
              (tx.kind === "postgresql" ? " FOR UPDATE" : ""),
              o[1],
            );
            if (!row || !visibleOrder(parse(row.data)))
              fail(404, "Order not found.");
            const order = parse(row.data);
            // Only confirm cash collection for a delivered cash-on-delivery order.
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
              // Prevent status transitions that would invalidate recorded payment or delivery history.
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
              // Persist the updated snapshot once all administrative rules pass.
              "UPDATE orders SET data=? WHERE id=?",
              JSON.stringify(order),
              o[1],
            );
            return order;
          });
          return send(200, order);
        }
        // Validate restaurant contact details and delivery pricing before saving settings.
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
      // Return safe API messages without exposing unexpected server internals.
      if (!e.status) console.error(e);
      return send(e.status || 500, {
        error: e.status ? e.message : "Something went wrong. Please try again.",
      });
    }
  });
  // Stop the email worker before closing the database connection.
  // Wait for email and database cleanup before reporting server shutdown.
  const closeHttpServer = server.close.bind(server);
  let cleanup;

  server.close = (callback) =>
    closeHttpServer((error) => {
      if (error) {
        callback?.(error);
        return;
      }

      cleanup ??= (async () => {
        try {
          await outbox.stop();
        } finally {
          await db.close();
        }
      })();

      cleanup.then(
        () => callback?.(),
        (error) => {
          console.error("Database close failed.");
          callback?.(error);
        },
      );
    });
  return server;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  // Start listening only when this module is executed directly.
  const port = Number(process.env.PORT || 3000);
  const server = await createServer();
  server.listen(port, "0.0.0.0", () =>
    console.log("Feasts at K running at http://localhost:" + port),
  );
  process.on("SIGTERM", () => server.close());
}
