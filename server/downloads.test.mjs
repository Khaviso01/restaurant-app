import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "./index.mjs";

// Verify public APK download redirects without contacting the external provider.
test("APK download is public, redirects to the configured URL and restricts filenames", async () => {
  // Preserve the existing environment configuration for restoration after testing.
  const previousUrl = process.env.APK_DOWNLOAD_URL;
  const downloadUrl =
    "https://example.com/releases/feasts-at-k.apk";

  delete process.env.APK_DOWNLOAD_URL;

  let server;

  try {
    // Initialise an isolated server using an in-memory database.
    server = await createServer({ dbPath: ":memory:" });

    await new Promise((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );

    const base = "http://127.0.0.1:" + server.address().port;
    const url = base + "/downloads/feasts-at-k.apk";

    // Downloads must remain unavailable when no release URL is configured.
    assert.equal((await fetch(url)).status, 404);
    assert.equal(
      (await fetch(url, { method: "HEAD" })).status,
      404,
    );

    process.env.APK_DOWNLOAD_URL = downloadUrl;

    // Validate HEAD redirects, response headers and the absence of a response body.
    const head = await fetch(url, {
      method: "HEAD",
      redirect: "manual",
    });

    assert.equal(head.status, 302);
    assert.equal(head.headers.get("location"), downloadUrl);
    assert.equal(head.headers.get("cache-control"), "no-store");
    assert.equal((await head.arrayBuffer()).byteLength, 0);

    // Verify GET requests redirect to the configured external release URL.
    const download = await fetch(url, {
      redirect: "manual",
    });

    assert.equal(download.status, 302);
    assert.equal(download.headers.get("location"), downloadUrl);
    assert.equal(download.headers.get("cache-control"), "no-store");

    // Restrict the download endpoint to supported HTTP methods.
    const post = await fetch(url, { method: "POST" });

    assert.equal(post.status, 405);
    assert.equal(post.headers.get("allow"), "GET, HEAD");

    // Prevent access to unrelated files and unauthorised APK filenames.
    assert.equal(
      (await fetch(base + "/downloads/private.txt")).status,
      404,
    );

    assert.equal(
      (await fetch(base + "/downloads/another-app.apk")).status,
      404,
    );

    // Confirm downloads become unavailable when the release URL is removed.
    delete process.env.APK_DOWNLOAD_URL;
    assert.equal((await fetch(url)).status, 404);
  } finally {
    // Restore the original environment and release server resources.
    if (previousUrl === undefined) {
      delete process.env.APK_DOWNLOAD_URL;
    } else {
      process.env.APK_DOWNLOAD_URL = previousUrl;
    }

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  }
});