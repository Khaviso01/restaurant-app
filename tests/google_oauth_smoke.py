"""Run against tests/google-oauth-browser-fixture.mjs ONLY, not the hosted restaurant."""

import os
from urllib.parse import urlsplit, parse_qs, urlencode
from playwright.sync_api import sync_playwright, expect

# Configure the isolated local OAuth test environment.
base = "http://127.0.0.1:" + os.environ.get("GOOGLE_FIXTURE_PORT", "3091")


# Intercept Google authorisation requests and simulate a successful callback.
def fake_google(route):
    params = parse_qs(urlsplit(route.request.url).query)

    assert params["redirect_uri"][0] == base + "/api/auth/google/callback"

    route.fulfill(
        status=302,
        headers={
            "Location": base + "/api/auth/google/callback?" + urlencode({
                "state": params["state"][0],
                "code": params["nonce"][0],
            }),
        },
    )


with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_PATH"),
        args=["--no-sandbox"],
    )

    # Test Google registration using a desktop viewport.
    page = browser.new_page(viewport={"width": 1440, "height": 900})

    page.route(
        "https://accounts.google.com/o/oauth2/v2/auth?**",
        fake_google,
    )

    page.goto(base + "/register")

    expect(
        page.get_by_role("button", name="Continue with Google")
    ).to_be_visible(timeout=20000)

    page.get_by_role("button", name="Continue with Google").click()

    # Verify that Google identity details automatically populate the registration form.
    expect(
        page.get_by_label("Name", exact=True)
    ).to_have_value("Tendai", timeout=20000)

    expect(
        page.get_by_label("Surname", exact=True)
    ).to_have_value("Customer")

    # Complete the additional customer information required by the restaurant.
    page.get_by_label("Contact number", exact=True).fill("0711234567")
    page.get_by_label("Delivery address", exact=True).fill("Example Street")

    page.get_by_role(
        "button", name="Create account", exact=True
    ).click()

    # Confirm successful registration redirects the customer to the home page.
    expect(page).to_have_url(base + "/", timeout=15000)

    page.close()

    # Use a fresh browser context to test returning customer login at mobile width.
    page = browser.new_page(viewport={"width": 375, "height": 812})

    page.route(
        "https://accounts.google.com/o/oauth2/v2/auth?**",
        fake_google,
    )

    page.goto(base + "/login")

    expect(
        page.get_by_role("button", name="Continue with Google")
    ).to_be_visible(timeout=20000)

    page.get_by_role("button", name="Continue with Google").click()

    # Verify returning customers reach their profile without repeating registration.
    expect(page).to_have_url(base + "/profile", timeout=15000)

    browser.close()

print("Passed: desktop Google signup and mobile-width returning Google login.")