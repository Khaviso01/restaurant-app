"""Verify the browsing surfaces, footer visibility and flat account workspace."""
import os
from browser_helpers import sign_in_customer, sign_in_admin, new_customer
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")
captures = Path(os.environ.get("FEASTS_SCREENSHOTS", "/tmp/feasts-layout-check"))
captures.mkdir(parents=True, exist_ok=True)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH"),
        args=["--no-sandbox", "--disable-dev-shm-usage", "--single-process", "--no-zygote"],
    )
    page = browser.new_page(viewport={"width": 1440, "height": 900})

    def verify_footer(visible):
        expected = 1 if visible else 0
        expect(page.get_by_label("Download the Feasts at K app", exact=True)).to_have_count(expected)
        expect(page.get_by_text("Staff access ↗", exact=True)).to_have_count(expected)
        expect(page.get_by_text("Visit us", exact=True)).to_have_count(expected)
        if visible:
            section = page.get_by_label("Download the Feasts at K app", exact=True)
            # Preserve the filled circle and the device frame, but remove the circle outline.
            styles = section.evaluate("""el => {
                const elements = [...el.querySelectorAll('*')].map(e => getComputedStyle(e));
                const halo = elements.find(s => s.backgroundColor === 'rgb(48, 49, 45)');
                const frame = elements.find(s => s.backgroundColor === 'rgb(16, 17, 16)');
                return [halo?.borderTopWidth, frame?.borderTopWidth];
            }""")
            assert styles == ["0px", "2px"], styles

    def card_metrics():
        button = page.get_by_role("button", name="View The K Classic", exact=True)
        expect(button).to_be_visible(timeout=30000)
        # The card is the direct parent of the food-details button.
        return button.evaluate("""el => {
            const card = el.parentElement, rect = card.getBoundingClientRect();
            const css = getComputedStyle(card), img = el.querySelector('img');
            const ancestorColors = [];
            for (let n = card.parentElement; n; n = n.parentElement)
              ancestorColors.push(getComputedStyle(n).backgroundColor);
            return {width: rect.width, height: rect.height, left: rect.left,
              bg: css.backgroundColor, border: css.borderTopWidth,
              image: img ? [img.getBoundingClientRect().width, img.getBoundingClientRect().height] : null,
              surface: ancestorColors.find(c => c !== 'rgba(0, 0, 0, 0)')};
        }""")

    # The same component and white background are used on Home and Menu.
    for width in (1440, 1024, 768, 375, 320):
        page.set_viewport_size({"width": width, "height": 900})
        page.goto(base + "/")
        home = card_metrics()
        verify_footer(True)
        page.goto(base + "/menu")
        menu = card_metrics()
        verify_footer(True)
        assert home == menu, (width, home, menu)
        assert menu["border"] == "0px"
        assert menu["surface"] == "rgb(255, 255, 255)"
        assert page.evaluate("document.documentElement.scrollWidth") <= width
        if width in (1440, 375):
            page.screenshot(path=str(captures / f"menu-{width}.png"))
        if width == 1440:
            page.get_by_label("Download the Feasts at K app", exact=True).screenshot(
                path=str(captures / "download-desktop.png")
            )
        print(f"{width}px: identical Home/Menu card layout and background")

    # Sign in and verify the profile before testing its narrower layouts.
    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto(base + "/profile")
    sign_in_customer(page, base)
    expect(page.get_by_test_id("account-workspace")).to_be_visible()
    for width in (1440, 1024, 768, 375, 320):
        page.set_viewport_size({"width": width, "height": 900})
        page.goto(base + "/profile")
        workspace = page.get_by_test_id("account-workspace")
        expect(workspace).to_be_visible()
        expect(page.get_by_text("My profile", exact=True)).to_have_count(0)
        verify_footer(False)
        geometry = workspace.evaluate("""el => {
            const css = getComputedStyle(el), r = el.getBoundingClientRect();
            return {border: css.borderTopWidth, radius: css.borderTopLeftRadius,
                bg: css.backgroundColor, width: r.width, height: r.height};
        }""")
        assert geometry["border"] == "0px" and geometry["radius"] == "0px", geometry
        assert geometry["bg"] == "rgb(255, 255, 255)", geometry
        assert geometry["width"] >= min(width, 1200) - 1, geometry
        assert page.evaluate("document.documentElement.scrollWidth") <= width
        if width in (1440, 375):
            page.screenshot(path=str(captures / f"profile-{width}.png"))
        if width < 900:
            page.get_by_role("button", name="Personal information", exact=True).click()
        expect(page.get_by_test_id("account-panel-personal")).to_be_visible()
        verify_footer(False)
        expect(page.get_by_label("Email", exact=True)).not_to_be_editable()
        if width in (1440, 375):
            page.screenshot(path=str(captures / f"edit-profile-{width}.png"))
        print(f"{width}px: flat profile, editing and hidden footer verified")

    for route in ("favourites", "orders", "cart", "checkout", "login", "register"):
        page.goto(base + "/" + route)
        page.get_by_label("Feasts at K home", exact=True).wait_for()
        verify_footer(False)

    browser.close()
print("Passed: browsing/footer restrictions and responsive account workspace.")
