"""Test the real responsive profile, using a fresh isolated database."""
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
    page.goto(base + "/profile")
    sign_in_customer(page, base)
    personal = page.get_by_test_id("account-panel-personal")
    personal.wait_for(timeout=30000)
    expect(page.get_by_role("button", name="Edit profile", exact=True)).to_have_count(0)
    expect(personal.get_by_label("Email", exact=True)).not_to_be_editable()
    name = personal.get_by_label("Name", exact=True)
    original = name.input_value()
    name.fill("Discard me")
    personal.get_by_role("button", name="Cancel", exact=True).click()
    expect(name).to_have_value(original)
    name.fill("Profile tester")
    personal.get_by_role("button", name="Save changes", exact=True).click()
    page.get_by_text("Profile updated successfully.").wait_for()

    # Updating each separate panel must retain the fields already saved in another.
    page.get_by_role("button", name="Delivery address", exact=True).click()
    delivery = page.get_by_test_id("account-panel-delivery")
    expect(delivery.get_by_label("Name", exact=True)).to_have_count(0)
    delivery.get_by_label("Delivery address", exact=True).fill("123 Profile Test Street")
    delivery.get_by_role("button", name="Save changes", exact=True).click()
    expect(delivery.get_by_role("button", name="Save changes", exact=True)).to_be_disabled()
    expect(page.get_by_role("button", name="Payment method", exact=True)).to_have_count(0)

    page.reload()
    expect(personal.get_by_label("Name", exact=True)).to_have_value("Profile tester")
    page.get_by_role("button", name="Delivery address", exact=True).click()
    expect(delivery.get_by_label("Delivery address", exact=True)).to_have_value("123 Profile Test Street")
    # On smaller devices the account hub opens one panel at a time.
    for width in (768, 375, 320):
        page.set_viewport_size({"width": width, "height": 812})
        page.goto(base + "/profile")
        page.get_by_test_id("account-workspace").wait_for()
        expect(page.get_by_test_id("account-panel-personal")).to_have_count(0)
        page.get_by_role("button", name="Personal information", exact=True).click()
        expect(personal.get_by_label("Name", exact=True)).to_have_value("Profile tester")
        assert page.evaluate("document.documentElement.scrollWidth") <= width
        page.get_by_role("button", name="Go back", exact=True).click()
        expect(page.get_by_role("button", name="Favourites", exact=True)).to_be_visible()
    browser.close()

print("Passed: distinct profile sections, cancellation, saved data and mobile navigation.")
