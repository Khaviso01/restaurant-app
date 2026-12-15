"""Exercise the order-history accordion and customer navigation with a fresh isolated database."""
import os
from browser_helpers import sign_in_customer, sign_in_admin, new_customer
from pathlib import Path
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")
captures = Path(os.environ.get("FEASTS_SCREENSHOTS", "/tmp/feasts-order-history"))
captures.mkdir(parents=True, exist_ok=True)

with sync_playwright() as playwright:
    api = playwright.request.new_context(base_url=base)
    def call(method, path, body=None, token=None):
        response = api.fetch("/api" + path, method=method, data=body,
                             headers={"Authorization": "Bearer " + token} if token else {})
        assert response.ok, (path, response.status, response.text())
        return response.json()

    credentials = new_customer()
    customer = call("POST", "/register", credentials)["token"]
    admin = call("POST", "/login", {"email": "staff@example.test", "password": "StrongStaff123!"})["token"]
    orders = []
    # Use real test checkout requests so the UI displays actual historic order data.
    for i, status in enumerate(("Pending", "Out for delivery", "Delivered")):
        order = call("POST", "/orders", {
            "requestId": str(uuid4()), "address": "12 Test Street, Polokwane", "paymentMethod": "cash-on-delivery",
            "lines": [{"foodId": "burger", "quantity": i + 1,
                       "selections": {"side": ["fries"], "extra": ["cheese"]}}],
        }, customer)
        call("PUT", "/admin/orders/" + order["id"], {"status": status}, admin)
        orders.append(order)
    api.dispose()

    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH"),
        args=["--no-sandbox", "--disable-dev-shm-usage", "--single-process", "--no-zygote"],
    )
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.goto(base)
    expect(page.get_by_text("Browse by food type", exact=True)).to_be_visible(timeout=30000)
    expect(page.get_by_text("Orders", exact=True)).to_have_count(0)
    page.get_by_role("button", name="Sign in", exact=True).click()
    sign_in_customer(page, base, credentials)
    expect(page.get_by_test_id("account-workspace")).to_be_visible()
    page.get_by_role("button", name="Order history", exact=True).click()
    rows = page.get_by_test_id("order-history-row")
    toggles = page.get_by_test_id("order-history-toggle")
    details = page.get_by_test_id("order-history-details")

    for width in (1440, 1024, 768, 375, 320):
        page.set_viewport_size({"width": width, "height": 900})
        page.goto(base + "/orders")
        expect(rows).to_have_count(3)
        expect(details).to_have_count(0)
        expect(toggles.first).to_have_attribute("aria-expanded", "false")
        for row in rows.all():
            assert row.bounding_box()["height"] <= 110, (width, row.bounding_box())
        assert page.evaluate("document.documentElement.scrollWidth") <= width
        if width in (1440, 375):
            page.screenshot(path=str(captures / f"orders-{width}.png"))
        toggles.first.click()
        expect(toggles.first).to_have_attribute("aria-expanded", "true")
        expect(details).to_have_count(1)
        expect(details.get_by_text("Delivery: 12 Test Street, Polokwane", exact=True)).to_be_visible()
        expect(details.get_by_text("Cash on delivery · Due on delivery", exact=True)).to_be_visible()
        expect(details.get_by_text("Delivery fee", exact=True)).to_be_visible()
        expect(details.get_by_text("Golden fries", exact=False)).to_be_visible()
        if width in (1440, 375):
            page.screenshot(path=str(captures / f"orders-expanded-{width}.png"))
        toggles.nth(1).click()
        expect(toggles.first).to_have_attribute("aria-expanded", "false")
        expect(toggles.nth(1)).to_have_attribute("aria-expanded", "true")
        expect(details).to_have_count(1)
        toggles.nth(1).click()
        expect(details).to_have_count(0)
        assert page.evaluate("document.documentElement.scrollWidth") <= width
        print(f"{width}px: compact rows, expand/collapse and complete details verified")

    # Favourite actions remain functional after expanding the order.
    toggles.first.click()
    page.get_by_role("button", name="Add to favourites", exact=True).click()
    expect(page.get_by_role("button", name="Remove from favourites", exact=True)).to_be_visible()
    page.get_by_role("button", name="Back to profile", exact=True).click()
    page.get_by_role("button", name="Favourites", exact=True).click()
    expect(page.get_by_text("My favourite orders", exact=True)).to_be_visible()
    expect(page.get_by_text("Order #" + orders[-1]["id"][:8].upper(), exact=True)).to_be_visible()
    page.goto(base + "/orders")
    toggles.first.click()
    page.get_by_role("button", name="Remove from favourites", exact=True).click()
    expect(page.get_by_role("button", name="Add to favourites", exact=True)).to_be_visible()

    # Refresh resets the accordion; mobile retains only Home and Menu in its hamburger.
    page.get_by_role("button", name="Refresh", exact=True).click()
    expect(rows).to_have_count(3)
    expect(details).to_have_count(0)
    page.get_by_label("Open navigation", exact=True).click()
    expect(page.get_by_role("button", name="Orders", exact=True)).to_have_count(0)
    expect(page.get_by_role("button", name="Back to profile", exact=True)).to_be_visible()
    browser.close()
print("Passed: order-history accordion, favourite persistence, refresh and navigation.")
