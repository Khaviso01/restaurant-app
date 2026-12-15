"""Check that large hero photos remain contained at all responsive breakpoints."""
import os
from playwright.sync_api import sync_playwright

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH"),
        args=["--no-sandbox", "--disable-dev-shm-usage"],
    )
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.goto(base)
    frame = page.get_by_test_id("hero-food-frame")
    frame.wait_for(timeout=30000)
    # The featured meal stays clickable, without a name/price badge overlay.
    assert frame.get_by_text("The K Classic", exact=True).count() == 0
    assert frame.get_by_text("From R89.00", exact=True).count() == 0
    assert frame.get_by_text("Fresh from the grill ↗", exact=True).count() == 1

    # Start at desktop, then resize the same page through tablet and phone layouts.
    for width in (1440, 1024, 900, 768, 375, 320, 1440):
        page.set_viewport_size({"width": width, "height": 900})
        frame.scroll_into_view_if_needed()
        page.wait_for_function("""() => {
          const frame = document.querySelector('[data-testid="hero-food-frame"]');
          if (!frame) return false;
          const rect = frame.getBoundingClientRect();
          const img = frame.querySelector('img');
          return rect.width > 0 && rect.height > 0
            && Math.abs(rect.width / rect.height - 1.17) < 0.02
            && img && img.complete && img.naturalWidth > 0;
        }""")
        rect = frame.bounding_box()
        assert rect["width"] <= width and rect["x"] >= 0, (width, rect)
        assert rect["x"] + rect["width"] <= width + 1, (width, rect)
        image = frame.locator('[aria-label="burger food photograph"]').first
        assert image.evaluate("""node => {
          const photo = node.getBoundingClientRect();
          const frame = node.closest('[data-testid="hero-food-frame"]').getBoundingClientRect();
          return Math.abs(photo.width - frame.width) < 1
            && Math.abs(photo.height - frame.height) < 1
            && getComputedStyle(node.firstElementChild).backgroundSize === 'contain'
            && getComputedStyle(node).backgroundColor === 'rgba(0, 0, 0, 0)';
        }"""), (width, rect)
        print(f"{width}px viewport: {rect['width']:.0f} × {rect['height']:.0f} hero")
    browser.close()

print("Passed: hero is bounded, transparent and uncropped at every breakpoint.")
