import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "./index.mjs";
import { openDatabase, ensureSchema } from "./database.mjs";
import { MAX_IMAGE_BYTES } from "./menu-images.mjs";

// Two small, real PNG images provide repeatable binary upload fixtures.
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAFElEQVR4nGP8byTCAANMDEgANwcAQWkBTZnC1gkAAAAASUVORK5CYII=", "base64");
const second = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAFElEQVR4nGMUOWHEAANMDEgANwcANaIBFqnT7KcAAAAASUVORK5CYII=", "base64");
const dataUrl = (bytes) => "data:image/png;base64," + bytes.toString("base64");
const credentials = { email: "photo-admin@example.test", password: "StrongPhotoPass123!" };
const food = { name: "Fresh salad", description: "Seasonal vegetables", category: "Starters", price: 5000, available: true, groups: [], image: "fries" };

// The same workflow runs against file-backed SQLite and an explicitly disposable PostgreSQL database.
async function exerciseUploads(options) {
  let server, base;
  async function start() {
    server = await createServer({ ...options, adminCredentials: credentials, mailer: null, paystack: null, testPayments: false });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    base = "http://127.0.0.1:" + server.address().port;
  }
  async function stop() {
    if (server) {
      const active = server;
      server = null;
      await new Promise((resolve) => active.close(resolve));
    }
  }
  async function call(path, method = "GET", body, token) {
    const response = await fetch(base + "/api" + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, data: await response.json() };
  }
  async function assertPhoto(path, expected) {
    const photo = await fetch(base + path);
    assert.equal(photo.status, 200);
    assert.equal(photo.headers.get("content-type"), "image/png");
    assert.equal(photo.headers.get("cache-control"), "public, max-age=31536000, immutable");
    assert.deepEqual(Buffer.from(await photo.arrayBuffer()), expected);
  }
  try {
    await start();
    const upload = { ...food, imageUpload: dataUrl(png) };
    assert.equal((await call("/admin/menu", "POST", upload)).status, 401);
    const customer = await call("/register", "POST", { name: "Test", surname: "Customer", email: "photo-customer@example.test", password: "StrongPass123!", phone: "0711234567", address: "Example street" });
    assert.equal(customer.status, 201);
    assert.equal((await call("/admin/menu", "POST", upload, customer.data.token)).status, 403);
    const login = await call("/login", "POST", credentials);
    assert.equal(login.status, 200);
    const token = login.data.token;
    // Reject invalid formats, mismatched bytes, oversized uploads and nonexistent references.
    for (const invalid of ["data:image/svg+xml;base64,PHN2Zz4=", "data:image/png;base64,AA==", "data:image/jpeg;base64," + png.toString("base64")])
      assert.equal((await call("/admin/menu", "POST", { ...food, imageUpload: invalid }, token)).status, 400);
    assert.equal((await call("/admin/menu", "POST", { ...food, imageUpload: dataUrl(Buffer.alloc(MAX_IMAGE_BYTES + 3)) }, token)).status, 413);
    assert.equal((await call("/admin/menu", "POST", { ...food, image: "/api/menu-images/" + "a".repeat(64) }, token)).status, 400);
    assert.equal((await call("/register", "POST", { excess: "x".repeat(251000) })).status, 413);

    const created = await call("/admin/menu", "POST", upload, token);
    assert.equal(created.status, 201);
    const { id, image: firstPath } = created.data;
    assert.match(firstPath, /^\/api\/menu-images\/[a-f0-9]{64}$/);
    assert.equal(created.data.imageUpload, undefined);
    const catalogue = await call("/catalog");
    assert.equal(catalogue.data.menu.find((item) => item.id === id).image, firstPath);
    assert.equal(catalogue.data.menu.find((item) => item.id === "burger").image, "burger");
    await assertPhoto(firstPath, png);
    const head = await fetch(base + firstPath, { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(Number(head.headers.get("content-length")), png.length);
    assert.equal((await head.arrayBuffer()).byteLength, 0);
    assert.equal((await fetch(base + "/api/menu-images/" + "a".repeat(64))).status, 404);

    // Updating the price leaves the original photo untouched.
    const edited = await call("/admin/menu/" + id, "PUT", { ...created.data, price: 6000 }, token);
    assert.equal(edited.status, 200);
    assert.equal(edited.data.image, firstPath);
    const replaced = await call("/admin/menu/" + id, "PUT", { ...edited.data, imageUpload: dataUrl(second) }, token);
    assert.equal(replaced.status, 200);
    const secondPath = replaced.data.image;
    assert.notEqual(secondPath, firstPath);
    await assertPhoto(secondPath, second);
    // A duplicate upload reuses the same immutable identifier.
    const duplicate = await call("/admin/menu", "POST", { ...food, imageUpload: dataUrl(second) }, token);
    assert.equal(duplicate.data.image, secondPath);
    assert.equal((await call("/admin/menu/" + duplicate.data.id, "DELETE", undefined, token)).status, 200);
    await assertPhoto(firstPath, png);

    // Restart the HTTP server and reconnect to the same persistent database.
    await stop();
    await start();
    const after = await call("/catalog");
    assert.equal(after.data.menu.find((item) => item.id === id).image, secondPath);
    await assertPhoto(secondPath, second);
    await assertPhoto(firstPath, png);
    const check = await openDatabase(options);
    try {
      assert.equal((await check.all("SELECT id FROM menu_images")).length, 2);
    } finally {
      await check.close();
    }
  } finally {
    await stop();
  }
}

test("admin food photo uploads persist through SQLite restart", async () => {
  const directory = await mkdtemp(join(tmpdir(), "feasts-photos-"));
  try {
    await exerciseUploads({ dbPath: join(directory, "menu.sqlite") });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

// Use a separate empty test database from the existing general API integration suite.
// Never point TEST_IMAGE_DATABASE_URL at the restaurant's production database.
test("admin food photo uploads persist through PostgreSQL restart", {
  skip: !process.env.TEST_IMAGE_DATABASE_URL,
}, async () => {
  const databaseUrl = process.env.TEST_IMAGE_DATABASE_URL;
  const db = await openDatabase({ databaseUrl });
  try {
    await ensureSchema(db);
    for (const table of ["users", "sessions", "menu", "menu_images", "settings", "orders", "favourites", "payment_intents"]) {
      assert.equal(await db.get("SELECT 1 FROM " + table + " LIMIT 1"), undefined, "Use an empty disposable test database.");
    }
  } finally {
    await db.close();
  }
  await exerciseUploads({ databaseUrl });
});
