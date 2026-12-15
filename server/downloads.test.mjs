import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "./index.mjs";

// Test with isolated fixture bytes, never a fake APK in the real release folder.
test("APK download is public, streamed as an attachment and limited to the release filename", async () => {
  const downloadDir = await mkdtemp(join(tmpdir(), "feasts-apk-test-"));
  const server = await createServer({ dbPath: ":memory:", downloadDir });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  const url = base + "/downloads/feasts-at-k.apk";
  try {
    assert.equal((await fetch(url)).status, 404);
    assert.equal((await fetch(url, { method: "HEAD" })).status, 404);
    // Create temporary bytes to verify the download response without requiring a real build.
    const fixture = Buffer.from("isolated test bytes; not an Android application");
    await writeFile(join(downloadDir, "feasts-at-k.apk"), fixture);
    // Check installer content metadata without transmitting the file body.
    const head = await fetch(url, { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(head.headers.get("content-type"), "application/vnd.android.package-archive");
    assert.equal(head.headers.get("content-length"), String(fixture.length));
    assert.equal(head.headers.get("content-disposition"), 'attachment; filename="feasts-at-k.apk"');
    assert.equal((await head.arrayBuffer()).byteLength, 0);
    // Verify the GET response contains exactly the fixture bytes.
    const download = await fetch(url);
    assert.equal(download.status, 200);
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), fixture);
    assert.equal((await fetch(url, { method: "POST" })).status, 405);
    // Confirm unrelated files in the download directory are not publicly exposed.
    await writeFile(join(downloadDir, "private.txt"), "not public");
    assert.equal((await fetch(base + "/downloads/private.txt")).status, 404);
    await rm(join(downloadDir, "feasts-at-k.apk"));
    assert.equal((await fetch(url)).status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(downloadDir, { recursive: true, force: true });
  }
});
