"""Exercise hosted-checkout redirect, decline, verification and admin metrics using only a fake gateway."""
import os
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),args=["--no-sandbox","--disable-dev-shm-usage"])
    page=browser.new_page(viewport={"width":375,"height":812})
    errors=[]
    page.on("pageerror", lambda e:errors.append(str(e)))
    # Intercept only the external checkout; no payment provider is contacted.
    refs=[]
    def redirect_checkout(route):
        reference=route.request.url.rsplit("/",1)[-1]
        refs.append(reference)
        route.fulfill(status=302,headers={"location":base+"/api/paystack/callback?reference="+reference},body="")
    page.route("https://checkout.paystack.com/**", redirect_checkout)
    page.goto(base+"/register")
    expect(page.get_by_text("Create an account",exact=True)).to_be_visible(timeout=30000)
    expect(page.get_by_text("Payment method (test only)",exact=True)).to_have_count(0)
    for label,value in [("Name","Paystack"),("Surname","Customer"),("Contact number","0711234567"),("Delivery address","12 Test Street"),("Email",f"checkout-{uuid4().hex}@example.test"),("Password","StrongPassword123!")]:
        page.get_by_label(label,exact=True).fill(value)
    page.get_by_role("button",name="Create account",exact=True).click()
    expect(page).to_have_url(base+"/")
    page.goto(base+"/menu")
    page.get_by_role("button",name="Add The K Classic to cart",exact=True).click()
    page.get_by_label("Cart, 1 items",exact=True).click()
    page.get_by_role("button",name="Continue to checkout",exact=True).click()
    expect(page.get_by_text("Card payment · Paystack",exact=True)).to_be_visible()
    for width in (320,375,768,1440):
        page.set_viewport_size({"width":width,"height":900})
        page.wait_for_timeout(200)
        assert page.evaluate("document.documentElement.scrollWidth")<=width,width
    page.get_by_role("button",name="Pay with Paystack · R114.00",exact=True).click()
    expect(page.get_by_text("Payment not completed",exact=True)).to_be_visible(timeout=30000)
    expect(page.get_by_label("Cart, 1 items",exact=True)).to_be_visible()
    page.get_by_role("button",name="Return to checkout",exact=True).click()
    page.get_by_role("button",name="Pay with Paystack · R114.00",exact=True).click()
    expect(page.get_by_text("Order successful!",exact=True)).to_be_visible(timeout=30000)
    expect(page.get_by_text("Paystack · Test payment · visa •••• 4081 · No charge",exact=True)).to_be_visible()
    expect(page.get_by_label("Cart, 0 items",exact=True)).to_be_visible()
    # A replayed return URL must not empty a newly created cart.
    page.goto(base+"/menu")
    page.get_by_role("button",name="Add The K Classic to cart",exact=True).click()
    page.goto(base+"/payment-return?reference="+refs[-1])
    expect(page.get_by_text("Order successful!",exact=True)).to_be_visible()
    expect(page.get_by_label("Cart, 1 items",exact=True)).to_be_visible()
    page.goto(base+"/admin")
    page.get_by_label("Admin email",exact=True).fill("staff@example.test")
    page.get_by_label("Password",exact=True).fill("StrongStaff123!")
    page.get_by_role("button",name="Sign in as admin",exact=True).click()
    # A successful card payment is not delivered yet, so revenue stays at zero.
    expect(page.get_by_test_id("revenue-total")).to_have_text("R0.00")
    expect(page.get_by_test_id("revenue-chart").get_by_text("R114",exact=True)).to_have_count(0)
    page.get_by_role("button",name="Orders",exact=True).first.click()
    expect(page.get_by_text("Paystack · Test payment · visa •••• 4081 · No charge",exact=True)).to_be_visible()
    page.get_by_role("button",name="Delivered",exact=True).nth(1).click()
    expect(page.get_by_text("Order status updated.", exact=True)).to_be_visible()
    page.get_by_role("button",name="Overview",exact=True).click()
    expect(page.get_by_test_id("revenue-total")).to_have_text("R114.00")
    expect(page.get_by_test_id("revenue-chart").get_by_text("R114",exact=True)).to_be_visible()
    expect(page.get_by_text("Test revenue",exact=True)).to_have_count(0)
    assert not errors, errors
    browser.close()
print("Passed: Paystack hosted redirect, decline, saved cart, successful verification, delivered-order revenue, responsive checkout.")
