"""Verify the confirmation layout and receipt after real successful test checkout."""
import os
from browser_helpers import sign_in_customer, sign_in_admin, new_customer
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")
captures = Path(os.environ.get("FEASTS_SCREENSHOTS", "/tmp/feasts-confirmation"))
captures.mkdir(parents=True, exist_ok=True)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH"),
        args=["--no-sandbox", "--disable-dev-shm-usage", "--single-process", "--no-zygote"],
    )
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.goto(base + "/profile")
    sign_in_customer(page, base)
    expect(page.get_by_test_id("account-workspace")).to_be_visible(timeout=30000)

    def submit_order(two_items=False):
        page.get_by_role("button", name="Add The K Classic to cart", exact=True).click()
        if two_items:
            page.get_by_role("button", name="Add Golden Loaded Fries to cart", exact=True).click()
        count = 2 if two_items else 1
        page.get_by_label(f"Cart, {count} items", exact=True).click()
        page.get_by_role("button", name="Continue to checkout", exact=True).click()
        total = "R163.00" if two_items else "R114.00"
        with page.expect_response(lambda r: r.url.endswith("/api/orders") and r.request.method == "POST") as response:
            page.get_by_role("button", name=f"Place order · {total}", exact=True).click()
        assert response.value.ok, response.value.text()
        order = response.value.json()
        expect(page.get_by_text("Order successful!", exact=True)).to_be_visible()
        return order

    page.goto(base + "/menu")
    order = submit_order()

    # Verify receipt content and one unbroken canvas across desktop, tablet and mobile.
    for width, height in ((1440, 900), (1024, 900), (768, 900), (375, 812), (320, 740)):
        page.set_viewport_size({"width": width, "height": height})
        confirmation = page.get_by_test_id("order-confirmation")
        receipt = page.get_by_test_id("confirmation-receipt")
        expect(confirmation).to_be_visible()
        expect(page.get_by_text("Order #" + order["id"][:8].upper(), exact=True)).to_be_visible()
        expect(receipt.get_by_text("Order summary", exact=True)).to_be_visible()
        expect(receipt.get_by_text("1 × The K Classic", exact=True)).to_be_visible()
        expect(receipt.get_by_text("Golden fries", exact=True)).to_be_visible()
        expect(receipt.get_by_text("R89.00", exact=True).first).to_be_visible()
        expect(receipt.get_by_text("R25.00", exact=True)).to_be_visible()
        expect(receipt.get_by_text("Grand total", exact=True)).to_be_visible()
        expect(receipt.get_by_text("R114.00", exact=True)).to_be_visible()
        expect(receipt.get_by_text(order["address"], exact=True)).to_be_visible()
        expect(receipt.get_by_text("Cash on delivery · Due on delivery", exact=True)).to_be_visible()
        expect(receipt.locator("img")).to_have_count(1)
        assert receipt.locator("img").evaluate("(img) => img.complete && img.naturalWidth > 0")
        # Neither the content nor the receipt should have an enclosing border or paper background.
        styles = confirmation.evaluate("""el => {
            const outer = getComputedStyle(el);
            const inner = getComputedStyle(el.querySelector('[data-testid="confirmation-receipt"]'));
            const surrounding = el.parentElement.parentElement;
            return [outer.backgroundColor, outer.borderTopWidth, outer.borderTopLeftRadius,
                    inner.backgroundColor, inner.borderTopWidth];
        }""")
        assert styles == ["rgb(242, 240, 235)", "0px", "0px", "rgba(0, 0, 0, 0)", "0px"], styles
        assert page.evaluate("document.documentElement.scrollWidth") <= width, width
        expect(page.get_by_label("Download the Feasts at K app", exact=True)).to_have_count(0)
        expect(page.get_by_role("button", name="View my orders", exact=True)).to_be_visible()
        if width == 375:
            # At standard phone dimensions the primary action fits above bottom navigation.
            action = page.get_by_role("button", name="View my orders", exact=True).bounding_box()
            assert action and action["y"] + action["height"] <= height - 59, action
        if width in (1440, 375):
            page.get_by_text("Order placed successfully.", exact=True).wait_for(state="hidden", timeout=6000)
            page.screenshot(path=str(captures / f"confirmation-{width}.png"))
        print(f"{width}px: success screen, continuous canvas, correct receipt and responsive actions")

    # Verify the existing navigation plus a multi-item receipt on mobile.
    page.get_by_role("button", name="Back to menu", exact=True).click()
    expect(page.get_by_text("Explore our menu", exact=True)).to_be_visible()
    order = submit_order(two_items=True)
    receipt = page.get_by_test_id("confirmation-receipt")
    expect(receipt.get_by_test_id("receipt-line")).to_have_count(2)
    expect(receipt.get_by_text("1 × Golden Loaded Fries", exact=True)).to_be_visible()
    expect(receipt.get_by_text("R163.00", exact=True)).to_be_visible()
    page.get_by_role("button", name="View my orders", exact=True).click()
    expect(page.get_by_test_id("order-history-row")).to_have_count(2)
    expect(page.get_by_test_id("order-history-details")).to_have_count(0)
    browser.close()
print("Passed: server-confirmed success, item thumbnails, accurate totals, responsive layout and navigation.")
