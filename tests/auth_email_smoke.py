"""Exercise the real web screens with the isolated email-test-server fixture."""
import json
import os
import re
from pathlib import Path
from time import sleep
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")
capture = Path(os.environ["FEASTS_EMAIL_CAPTURE"])
email = f"customer-{uuid4().hex[:10]}@example.test"
password = "OriginalPass123!"
new_password = "UpdatedPass123!"
screens = Path(os.environ.get("FEASTS_SCREENSHOTS", "/tmp/feasts-v8-screens"))
screens.mkdir(parents=True, exist_ok=True)

def receipt(subject):
    for _ in range(100):
        if capture.exists():
            for line in capture.read_text().splitlines():
                data = json.loads(line)
                if data["to"] == [email] and data["subject"].startswith(subject):
                    return data
        sleep(.1)
    raise AssertionError("Expected email missing: " + subject)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"), args=["--no-sandbox","--disable-dev-shm-usage"])
    page = browser.new_page(viewport={"width":1440,"height":900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base + "/register")
    expect(page.get_by_text("Create an account", exact=True)).to_be_visible(timeout=30000)
    assert page.get_by_text("Payment method", exact=True).count() == 0
    for label,value in [("Name","Feast"),("Surname","Customer"),("Contact number","0711234567"),("Delivery address","12 Main Street"),("Email",email),("Password",password)]:
        page.get_by_label(label, exact=True).fill(value)
    expect(page.get_by_label("Password",exact=True)).to_have_attribute("type","password")
    page.get_by_role("button",name="Show password",exact=True).click()
    assert page.get_by_label("Password",exact=True).evaluate("(el) => el.type") == "text"
    page.get_by_role("button",name="Hide password",exact=True).click()
    for width in [320,375,768,1024,1440]:
        page.set_viewport_size({"width":width,"height":900})
        page.wait_for_timeout(300)
        assert page.evaluate("document.documentElement.scrollWidth")<=width
    page.get_by_role("button",name="Create account",exact=True).click()
    expect(page.get_by_text("Browse by food type",exact=True)).to_be_visible()
    expect(page).to_have_url(base + "/")
    page.get_by_role("button",name="My account",exact=True).click()
    expect(page.get_by_test_id("account-workspace")).to_be_visible()
    page.get_by_role("button",name="Sign out",exact=True).click()
    page.get_by_role("button",name="Yes, sign out",exact=True).click()
    page.goto(base + "/login")
    page.get_by_role("button",name="Forgot password?",exact=True).click()
    expect(page.get_by_text("Forgot your password?",exact=True)).to_be_visible()
    for width in [320,375,768,1024,1440]:
        page.set_viewport_size({"width":width,"height":900})
        page.wait_for_timeout(300)
        assert page.evaluate("document.documentElement.scrollWidth")<=width
        if width in [375,1440]: page.screenshot(path=str(screens/f"forgot-{width}.png"))
    page.get_by_label("Email address",exact=True).fill(email)
    page.get_by_role("button",name="Send reset link",exact=True).click()
    expect(page.get_by_text("Check your inbox",exact=True)).to_be_visible()
    reset = receipt("Reset your password")
    link = re.search(r"http://[^\s]+",reset["text"]).group()
    page.goto(link)
    page.get_by_label("New password",exact=True).fill(new_password)
    page.get_by_label("Confirm password",exact=True).fill("WrongPassword1!")
    page.get_by_role("button",name="Reset password",exact=True).click()
    expect(page.get_by_text("Passwords do not match.",exact=True)).to_be_visible()
    page.get_by_label("Confirm password",exact=True).fill(new_password)
    page.get_by_role("button",name="Show new password",exact=True).click()
    assert page.get_by_label("New password",exact=True).evaluate("(el) => el.type") == "text"
    page.get_by_role("button",name="Hide new password",exact=True).click()
    page.get_by_role("button",name="Reset password",exact=True).click()
    expect(page.get_by_text("Password updated",exact=True)).to_be_visible()
    receipt("Your password was changed")
    page.get_by_role("button",name="Back to sign in",exact=True).last.click()
    page.get_by_label("Email",exact=True).fill(email)
    page.get_by_label("Password",exact=True).fill(new_password)
    page.get_by_role("button",name="Sign in",exact=True).last.click()
    expect(page.get_by_test_id("account-workspace")).to_be_visible()
    page.goto(base + "/menu")
    page.get_by_role("button",name="Add The K Classic to cart",exact=True).click()
    page.get_by_label("Cart, 1 items",exact=True).click()
    page.get_by_role("button",name="Continue to checkout",exact=True).click()
    expect(page.get_by_text("Cash on delivery",exact=True)).to_be_visible()
    page.get_by_role("button",name="Place order · R114.00",exact=True).click()
    expect(page.get_by_text("Order successful!",exact=True)).to_be_visible(timeout=30000)
    expect(page.get_by_text("Cash on delivery · Due on delivery",exact=True)).to_be_visible()
    assert "R114.00" in receipt("Order confirmed")["text"]
    for width in [375,1440]:
        page.set_viewport_size({"width":width,"height":900})
        page.wait_for_timeout(300)
        assert page.evaluate("document.documentElement.scrollWidth")<=width
        page.screenshot(path=str(screens/f"confirmation-{width}.png"))
    page.goto(base + "/admin")
    page.get_by_label("Admin email",exact=True).fill("staff@example.test")
    page.get_by_label("Password",exact=True).fill("StrongStaff123!")
    page.get_by_role("button",name="Show password",exact=True).click()
    assert page.get_by_label("Password",exact=True).evaluate("(el) => el.type") == "text"
    page.get_by_role("button",name="Hide password",exact=True).click()
    page.get_by_role("button",name="Sign in as admin",exact=True).click()
    expect(page.get_by_text("Restaurant overview",exact=True)).to_be_visible()
    page.get_by_role("button",name="Orders",exact=True).first.click()
    page.get_by_role("button",name="Delivered",exact=True).last.click()
    page.get_by_role("button",name="Record cash payment",exact=True).click()
    page.get_by_role("button",name="Confirm payment",exact=True).click()
    expect(page.get_by_text("Cash on delivery · Paid",exact=True)).to_be_visible()
    assert not errors, errors
    browser.close()
print("Passed: responsive registration and recovery, password visibility, secure email link, order receipt, admin cash payment.")
