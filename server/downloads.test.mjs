import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createServer } from "./index.mjs";

// Verify public APK downloads using isolated test files instead of actual releases.
test("APK download is public, streamed as an attachment and limited to the release filename", async () => {
  // Create a temporary download directory and an isolated test server.
  const downloadDir = await mkdtemp(join(tmpdir(), "feasts-apk-test-"));
  const server = await createServer({ dbPath: ":memory:", downloadDir });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  const base = "http://127.0.0.1:" + server.address().port;
  const url = base + "/downloads/feasts-at-k.apk";

  try {
    // Return 404 when the release file is unavailable.
    assert.equal((await fetch(url)).status, 404);
    assert.equal((await fetch(url, { method: "HEAD" })).status, 404);

    const fixture = Buffer.from(
      "isolated test bytes; not an Android application",
    );

    await writeFile(join(downloadDir, "feasts-at-k.apk"), fixture);

    // Verify download metadata without transferring the file contents.
    const head = await fetch(url, { method: "HEAD" });

    assert.equal(head.status, 200);
    assert.equal(
      head.headers.get("content-type"),
      "application/vnd.android.package-archive",
    );
    assert.equal(
      head.headers.get("content-length"),
      String(fixture.length),
    );
    assert.equal(
      head.headers.get("content-disposition"),
      'attachment; filename="feasts-at-k.apk"',
    );
    assert.equal((await head.arrayBuffer()).byteLength, 0);

    // Confirm public download access and exact file content integrity.
    const download = await fetch(url);

    assert.equal(download.status, 200);
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), fixture);

    // Reject unsupported HTTP methods on the download endpoint.
    assert.equal((await fetch(url, { method: "POST" })).status, 405);

    // Prevent public access to unrelated files in the download directory.
    await writeFile(join(downloadDir, "private.txt"), "not public");

    assert.equal(
      (await fetch(base + "/downloads/private.txt")).status,
      404,
    );

    // Verify the endpoint returns 404 after the release file is removed.
    await rm(join(downloadDir, "feasts-at-k.apk"));
    assert.equal((await fetch(url)).status, 404);
  } finally {
    // Shut down the test server and remove temporary download fixtures.
    await new Promise((resolve) => server.close(resolve));
    await rm(downloadDir, { recursive: true, force: true });
  }
});