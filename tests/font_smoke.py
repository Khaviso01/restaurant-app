"""Verify Geist actually loads in both served Expo web apps, not just CSS names."""
import os
from playwright.sync_api import sync_playwright

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH"),
        args=["--no-sandbox", "--disable-dev-shm-usage"],
    )
    for path, marker in (("/", "Browse by food type"), ("/admin", "Restaurant workspace")):
        page = browser.new_page()
        page.goto(base + path)
        heading = page.get_by_text(marker, exact=True).first
        heading.wait_for(timeout=30000)
        # A declared font-family can still be rendered in a fallback font.
        # Require actual loaded FontFace objects for all four intended weights.
        faces = page.evaluate("""async () => {
            await document.fonts.ready;
            return Array.from(document.fonts, font => ({
                family: font.family.replace(/['"]/g, ''), status: font.status
            }));
        }""")
        print(path, faces)
        for weight in ("400Regular", "500Medium", "600SemiBold", "700Bold"):
            assert {"family": "Geist_" + weight, "status": "loaded"} in faces, (path, weight)
        assert "Geist_" in heading.evaluate("(node) => getComputedStyle(node).fontFamily")
        page.close()
    browser.close()
print("Passed: all four Geist weights loaded in customer and admin applications.")
