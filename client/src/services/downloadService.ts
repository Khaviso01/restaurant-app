import { apiBase } from "./api";

// Check that the release exists before navigating to the actual download.
export async function downloadAndroidApp() {
  const url = apiBase + "/downloads/feasts-at-k.apk";
  const response = await fetch(url, { method: "HEAD", cache: "no-store" });
  if (response.status === 404) {
    throw new Error("The Android app is not available for download yet.");
  }
  if (
    !response.ok ||
    !response.headers
      .get("content-type")
      ?.includes("application/vnd.android.package-archive")
  ) {
    throw new Error("The download is currently unavailable. Please try again.");
  }
  // The server sends an attachment; the browser downloads directly to disk.
  window.location.assign(url);
}
