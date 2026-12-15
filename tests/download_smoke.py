"""Test the website's download promotion with a temporary release fixture."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")
# The test server must be configured with this separate temporary directory.
fixture = Path(os.environ["FEASTS_TEST_DOWNLOAD_DIR"]) / "feasts-at-k.apk"
assert not fixture.exists(), "Use an empty test download directory."
fixture_bytes = b"APK download smoke test fixture (not an installable APK)"

Path(".artifacts/screenshots").mkdir(parents=True, exist_ok=True)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH"),
        args=["--no-sandbox", "--disable-dev-shm-usage"],
    )
    page = browser.new_page(accept_downloads=True)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base)
    banner = page.get_by_label("Download the Feasts at K app", exact=True)
    button = page.get_by_role("button", name="Download Android APK", exact=True)
    button.wait_for(timeout=30000)
    for width in (320, 375, 768, 1024, 1440):
        page.set_viewport_size({"width": width, "height": 900})
        banner.scroll_into_view_if_needed()
        page.wait_for_function("(width) => document.documentElement.scrollWidth <= width", arg=width, timeout=5000)
        assert page.evaluate("document.documentElement.scrollWidth") <= width
        assert banner.bounding_box()["width"] <= width
        assert "Geist_" in button.get_by_text("Download Android APK", exact=True).evaluate(
            "(node) => getComputedStyle(node).fontFamily"
        )
        preview = page.get_by_label("Preview of the Feasts at K mobile menu")
        assert preview.bounding_box()["width"] > 100
        if width in (375, 1440):
            banner.screenshot(path=f".artifacts/screenshots/download-{'mobile' if width == 375 else 'desktop'}.png")
    button.click()
    page.get_by_text("The Android app is not available for download yet.", exact=True).wait_for()
    # Publish temporary bytes to the isolated server and verify the actual browser download.
    fixture.write_bytes(fixture_bytes)
    try:
        with page.expect_download() as pending:
            button.click()
        download = pending.value
        assert download.suggested_filename == "feasts-at-k.apk"
        assert Path(download.path()).read_bytes() == fixture_bytes
        assert page.url == base + "/"
    finally:
        fixture.unlink(missing_ok=True)
    assert not errors, errors
    page.goto(base + "/admin")
    page.get_by_text("Restaurant workspace", exact=True).wait_for()
    assert page.get_by_role("button", name="Download Android APK").count() == 0
    browser.close()
print("Passed: responsive banner, Geist typography, missing release toast, real browser download, admin unaffected.")
