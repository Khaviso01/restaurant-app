"""Exercise signup and sandbox checkout with the isolated test-email server."""
import os
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")
email = f"sandbox-{uuid4().hex[:10]}@example.test"

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"), args=["--no-sandbox","--disable-dev-shm-usage"])
    page = browser.new_page(viewport={"width":375,"height":812})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base + "/register")
    expect(page.get_by_text("Payment method (test only)",exact=True)).to_be_visible(timeout=30000)
    for label,value in [("Name","Test"),("Surname","Customer"),("Contact number","0711234567"),("Delivery address","12 Main Street"),("Email",email),("Password","StrongPassword123!")]:
        page.get_by_label(label,exact=True).fill(value)
    expect(page.get_by_role("checkbox",name="Visa test card •••• 4242")).to_have_attribute("aria-checked","true")
    page.get_by_text("Mastercard test card",exact=True).click()
    page.get_by_role("button",name="Create account",exact=True).click()
    expect(page.get_by_text("Browse by food type",exact=True)).to_be_visible()
    expect(page).to_have_url(base + "/")
    page.goto(base + "/menu")
    page.get_by_role("button",name="Add The K Classic to cart",exact=True).click()
    page.get_by_label("Cart, 1 items",exact=True).click()
    page.get_by_role("button",name="Continue to checkout",exact=True).click()
    expect(page.get_by_role("checkbox",name="Mastercard test card •••• 4444")).to_have_attribute("aria-checked","true")
    page.get_by_text("Declined test card",exact=True).click()
    page.get_by_role("button",name="Place order · R114.00",exact=True).click()
    expect(page.get_by_text("Test payment declined. Choose another test card.",exact=True).first).to_be_visible()
    page.get_by_text("Mastercard test card",exact=True).click()
    page.get_by_role("button",name="Place order · R114.00",exact=True).click()
    expect(page.get_by_text("Order successful!",exact=True)).to_be_visible(timeout=30000)
    expect(page.get_by_text("Test order complete. No money was charged and no delivery will take place.",exact=True)).to_be_visible()
    expect(page.get_by_text("Test payment · Mastercard •••• 4444 · No charge",exact=True)).to_be_visible()
    for width in (320,375,768,1440):
        page.set_viewport_size({"width":width,"height":900})
        page.wait_for_timeout(300)
        assert page.evaluate("document.documentElement.scrollWidth")<=width
    page.goto(base + "/admin")
    page.get_by_label("Admin email",exact=True).fill("staff@example.test")
    page.get_by_label("Password",exact=True).fill("StrongStaff123!")
    page.get_by_role("button",name="Sign in as admin",exact=True).click()
    expect(page.get_by_text("Restaurant overview",exact=True)).to_be_visible()
    expect(page.get_by_text("R0.00",exact=True).first).to_be_visible()
    page.get_by_role("button",name="Orders",exact=True).first.click()
    expect(page.get_by_text("Test payment · Mastercard •••• 4444 · No charge",exact=True)).to_be_visible()
    assert not errors,errors
    browser.close()
print("Passed: test signup, saved card, declined payment, successful simulation, mobile layout and admin.")
