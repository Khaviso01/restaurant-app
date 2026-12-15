"""Verify quick-add, cart-first checkout, payment loading and default options."""
from pathlib import Path
import os
from browser_helpers import sign_in_customer, sign_in_admin, new_customer
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")
Path(".artifacts/screenshots").mkdir(parents=True, exist_ok=True)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH"),
        args=["--no-sandbox", "--disable-dev-shm-usage"],
    )
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    # Hold the real catalogue request so the startup loading state can be inspected.
    pending = []
    page.route("**/api/catalog", lambda route: pending.append(route))
    page.goto(base, wait_until="domcontentloaded")
    page.get_by_text("Getting your feast ready…", exact=True).wait_for(timeout=30000)
    page.wait_for_timeout(250)
    assert pending
    for route in pending:
        route.continue_()
    page.unroute_all(behavior="ignoreErrors")
    # Home and menu grids share the same quick-add behaviour.
    page.get_by_role("button", name="Add The K Classic to cart", exact=True).click()
    assert page.url == base + "/"
    page.get_by_label("Cart, 1 items", exact=True).wait_for()
    page.get_by_role("button", name="Order now", exact=True).click()
    page.get_by_text("Explore our menu", exact=True).wait_for()
    add = page.get_by_role("button", name="Add The K Classic to cart", exact=True)
    add.click()
    expect(page.get_by_label("Cart, 2 items", exact=True)).to_be_visible()
    expect(page.get_by_text("Make it yours", exact=True)).to_have_count(0)
    assert page.url.endswith("/menu")
    page.get_by_role("button", name="Add Golden Loaded Fries to cart", exact=True).click()
    page.get_by_label("Cart, 3 items", exact=True).click()
    page.get_by_text("Shopping cart", exact=True).wait_for()
    page.get_by_text("3 meals in your cart", exact=True).wait_for()
    expect(page.get_by_text("Golden fries", exact=True)).to_be_visible()
    expect(page.get_by_text("R178.00", exact=True)).to_be_visible()
    expect(page.get_by_text("R252.00", exact=True)).to_be_visible()
    page.get_by_role("button", name="Continue to checkout", exact=True).click()
    sign_in_customer(page, base)
    page.get_by_text("Checkout", exact=True).wait_for()
    pay = page.get_by_role("button", name="Place order · R252.00", exact=True)
    pay.wait_for()
    page.get_by_text("Signed in successfully.", exact=True).wait_for(state="hidden", timeout=6000)
    page.screenshot(path=".artifacts/screenshots/checkout-desktop.png")
    # Hold the first order request to inspect the modal after the fade animation.
    payment_requests = []
    page.route("**/api/orders", lambda route: payment_requests.append(route))
    pay.click()
    page.get_by_text("Placing your order", exact=True).wait_for()
    page.wait_for_timeout(400)
    assert payment_requests
    page.screenshot(path=".artifacts/screenshots/payment-processing-desktop.png")
    payment_requests.pop().fulfill(status=503, content_type="application/json", body='{"error":"Connection interrupted. Please retry."}')
    page.unroute_all(behavior="ignoreErrors")
    page.get_by_text("Connection interrupted. Please retry.").first.wait_for()
    expect(pay).to_be_enabled()
    # The failed submission leaves the cart intact; the next attempt completes the same order.
    page.get_by_role("button", name="Dismiss notification").click()
    page.set_viewport_size({"width": 375, "height": 812})
    page.wait_for_function("document.documentElement.scrollWidth <= 375")
    pay.scroll_into_view_if_needed()
    page.screenshot(path=".artifacts/screenshots/checkout-mobile.png")
    page.route("**/api/orders", lambda route: payment_requests.append(route))
    pay.click()
    page.get_by_text("Placing your order", exact=True).wait_for()
    page.wait_for_timeout(400)
    assert payment_requests
    page.screenshot(path=".artifacts/screenshots/payment-processing-mobile.png")
    payment_requests.pop().continue_()
    page.unroute_all(behavior="ignoreErrors")
    page.get_by_text("Order successful!", exact=True).wait_for()
    history_requests = []
    page.route("**/api/orders", lambda route: history_requests.append(route))
    page.get_by_role("button", name="View my orders", exact=True).click()
    page.get_by_text("Loading orders…", exact=True).wait_for()
    page.wait_for_timeout(200)
    assert history_requests
    history_requests.pop().continue_()
    page.unroute_all(behavior="ignoreErrors")
    page.get_by_text("Order history", exact=True).wait_for()
    page.get_by_text("Pending", exact=True).first.wait_for()
    page.get_by_test_id("order-history-toggle").first.click()
    expect(page.get_by_role("button", name="Add to favourites", exact=True)).to_have_count(1)
    assert not errors, errors
    browser.close()
print("Passed: direct quick-add, quantity merging, defaults, guest checkout, processing, failed submission retry, successful order, mobile checkout.")
