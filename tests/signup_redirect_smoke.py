"""Verify normal signup goes home and checkout signup returns to the pending cart."""
import os
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")

def register(page):
    email = f"signup-{uuid4().hex[:12]}@example.test"
    for label,value in [
        ("Name","Test"),("Surname","Customer"),("Contact number","0711234567"),
        ("Delivery address","12 Test Street"),("Email",email),("Password","StrongPassword123!")
    ]:
        page.get_by_label(label,exact=True).fill(value)
    page.get_by_role("button",name="Create account",exact=True).click()

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),args=["--no-sandbox","--disable-dev-shm-usage"])
    # Desktop: the ordinary header sign-in -> signup path should take new customers home.
    page = browser.new_page(viewport={"width":1440,"height":900})
    page.goto(base)
    page.get_by_role("button",name="Sign in",exact=True).click()
    page.get_by_text("New here? Create an account",exact=True).click()
    register(page)
    expect(page).to_have_url(base + "/")
    expect(page.get_by_role("button",name="My account",exact=True)).to_be_visible()
    page.close()
    # Mobile: register while checking out and retain the unpaid order.
    page = browser.new_page(viewport={"width":375,"height":812})
    page.goto(base + "/menu")
    page.get_by_role("button",name="Add The K Classic to cart",exact=True).click()
    page.get_by_label("Cart, 1 items",exact=True).click()
    page.get_by_role("button",name="Continue to checkout",exact=True).click()
    page.get_by_text("New here? Create an account",exact=True).click()
    register(page)
    expect(page).to_have_url(base + "/checkout")
    expect(page.get_by_text("Delivery details",exact=True)).to_be_visible()
    expect(page.get_by_role("button",name="Place order · R114.00",exact=True)).to_be_visible()
    browser.close()
print("Passed: desktop signup returns home; mobile checkout signup retains the pending order.")
