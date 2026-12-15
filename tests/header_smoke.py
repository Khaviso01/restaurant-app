"""Verify the header has only Home and Menu; profile access still works."""
import os
from browser_helpers import sign_in_customer, sign_in_admin, new_customer
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH"),
        args=["--no-sandbox", "--disable-dev-shm-usage"],
    )
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.goto(base)
    page.get_by_text("Browse by food type", exact=True).wait_for(timeout=30000)
    for name in ("Home", "Menu"):
        # First occurrence is the actual header link, ahead of the footer links.
        expect(page.get_by_text(name, exact=True).first).to_be_visible()
    expect(page.get_by_text("Profile", exact=True)).to_have_count(0)
    expect(page.get_by_text("Orders", exact=True)).to_have_count(0)
    page.get_by_role("button", name="Sign in", exact=True).click()
    sign_in_customer(page, base)
    page.get_by_test_id("account-workspace").wait_for()
    page.get_by_role("button", name="My account", exact=True).click()
    page.get_by_test_id("account-workspace").wait_for()

    # The hamburger also excludes Profile; it remains in the bottom navigation.
    page.set_viewport_size({"width": 375, "height": 812})
    page.get_by_label("Open navigation", exact=True).click()
    for name in ("Home", "Menu"):
        expect(page.get_by_role("button", name=name, exact=True).first).to_be_visible()
    expect(page.get_by_text("Profile", exact=True)).to_have_count(1)
    expect(page.get_by_text("Orders", exact=True)).to_have_count(0)
    page.get_by_label("Profile", exact=True).click()
    page.get_by_test_id("account-workspace").wait_for()
    page.get_by_role("button", name="Order history", exact=True).click()
    page.get_by_text("Order history", exact=True).wait_for()
    page.get_by_role("button", name="Back to profile", exact=True).click()
    page.get_by_test_id("account-workspace").wait_for()
    browser.close()
print("Passed: two header links on desktop and mobile; order history remains accessible from profile.")
