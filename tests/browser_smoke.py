"""Optional browser smoke test. Start the isolated fixture with a fresh test database first."""
from pathlib import Path
import os
from browser_helpers import sign_in_customer, sign_in_admin, new_customer
from playwright.sync_api import sync_playwright

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")
executable = os.environ.get("CHROMIUM_PATH")

Path(".artifacts/screenshots").mkdir(parents=True, exist_ok=True)

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=executable,
        args=["--no-sandbox", "--disable-dev-shm-usage", "--single-process", "--no-zygote"],
    )
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base)
    page.get_by_text("Browse by food type").wait_for(timeout=30000)
    assert page.get_by_role("button", name="Explore menu", exact=True).count() == 0
    page.get_by_role("button", name="Order now", exact=True).click()
    page.get_by_role("button", name="View The K Classic").click()
    page.get_by_text("Extra cheese", exact=True).click()
    page.get_by_role("button", name="Increase quantity").click()
    page.get_by_role("button", name="Add to cart · R198.00").click()
    page.get_by_role("button", name="Continue to checkout").click()
    sign_in_customer(page, base)
    page.get_by_text("Checkout", exact=True).wait_for()
    page.get_by_role("button", name="Place order · R223.00", exact=True).click()
    page.get_by_text("Placing your order", exact=True).wait_for()
    page.get_by_text("Order successful!").wait_for()
    page.get_by_role("button", name="View my orders").click()
    page.get_by_text("Order history", exact=True).wait_for()
    page.get_by_text("Pending", exact=True).first.wait_for()
    page.get_by_test_id("order-history-toggle").first.click()
    # Save the completed order and find it exclusively through the profile.
    page.get_by_role("button", name="Add to favourites", exact=True).click()
    page.get_by_text("Added to favourites.", exact=True).wait_for()
    page.get_by_role("button", name="Remove from favourites", exact=True).wait_for()
    page.get_by_role("button", name="My account", exact=True).click()
    page.get_by_role("button", name="Favourites", exact=True).click()
    page.get_by_text("My favourite orders", exact=True).wait_for()
    page.get_by_text("2 × The K Classic", exact=True).wait_for()
    page.get_by_text("Extra cheese", exact=False).first.wait_for()
    page.reload()
    page.get_by_text("2 × The K Classic", exact=True).wait_for()
    for device, width, height in [("desktop", 1440, 900), ("mobile", 375, 812)]:
        page.set_viewport_size({"width": width, "height": height})
        # Allow React Native's responsive layout to finish updating after resize.
        page.wait_for_function("(width) => document.documentElement.scrollWidth <= width", arg=width, timeout=5000)
        assert page.evaluate("document.documentElement.scrollWidth") <= width
        page.screenshot(path=f".artifacts/screenshots/favourites-{device}.png")
    page.set_viewport_size({"width": 1440, "height": 900})
    # Reordering must preserve unrelated items already in the cart.
    page.goto(base + "/menu")
    page.get_by_role("button", name="View Golden Loaded Fries").click()
    page.get_by_role("button", name="Add to cart · R49.00").click()
    page.get_by_role("button", name="My account", exact=True).click()
    page.get_by_role("button", name="Favourites", exact=True).click()
    page.get_by_role("button", name="Order again", exact=True).click()
    page.get_by_text("Favourite order added to your cart.", exact=True).wait_for()
    page.get_by_text("The K Classic", exact=True).wait_for()
    page.get_by_text("Golden Loaded Fries", exact=True).wait_for()
    page.get_by_text("Clear cart", exact=True).click()
    page.get_by_role("button", name="Clear cart", exact=True).click()
    page.get_by_text("Your cart is empty", exact=True).wait_for()
    page.get_by_role("button", name="My account", exact=True).click()
    page.get_by_role("button", name="Favourites", exact=True).click()
    page.get_by_role("button", name="Remove from favourites", exact=True).click()
    page.get_by_text("No favourites yet", exact=True).wait_for()
    page.get_by_text("Removed from favourites.", exact=True).wait_for()
    page.goto(base + "/admin")
    sign_in_admin(page)
    page.get_by_text("Restaurant overview", exact=True).wait_for()
    page.get_by_text("R0.00", exact=True).first.wait_for()
    page.get_by_role("button", name="Orders", exact=True).click()
    page.get_by_role("button", name="Preparing", exact=True).last.click()
    page.get_by_text("Order status updated.").wait_for()
    page.get_by_role("button", name="Food menu", exact=True).click()
    page.get_by_role("button", name="Add food item").click()
    page.get_by_label("Food name", exact=True).fill("Browser Test Starter")
    page.get_by_label("Category", exact=True).fill("Starters")
    page.get_by_label("Description", exact=True).fill("Freshly made test starter")
    page.get_by_label("Price (ZAR)", exact=True).fill("65")
    page.get_by_role("button", name="Save food item").click()
    page.get_by_text("Food item saved.").wait_for()
    page.get_by_text("Browser Test Starter", exact=True).wait_for()
    # Search narrows the list so the target row is unambiguous.
    page.get_by_label("Search food").fill("Browser Test Starter")
    page.get_by_text("Edit", exact=True).click()
    page.get_by_label("Price (ZAR)", exact=True).fill("70")
    page.get_by_role("button", name="Save food item").click()
    page.get_by_text("Food item saved.").wait_for()
    page.get_by_label("Search food").fill("Browser Test Starter")
    page.get_by_text("Starters · R70.00", exact=True).wait_for()
    page.get_by_text("Delete", exact=True).click()
    page.get_by_role("button", name="Confirm delete").click()
    page.get_by_text("Food item deleted.").wait_for()
    page.get_by_text("No food items", exact=True).wait_for()
    page.get_by_role("button", name="Restaurant", exact=True).click()
    page.get_by_label("Opening hours").fill("Daily · 09:00 – 21:00")
    page.get_by_role("button", name="Save restaurant details").click()
    page.get_by_text("Restaurant information updated.").wait_for()
    for width in [320, 375, 768, 1024, 1440]:
        page.set_viewport_size({"width": width, "height": 900})
        for path, marker in [("/", "Browse by food type"), ("/admin", "Restaurant overview")]:
            page.goto(base + path)
            page.get_by_text(marker, exact=True).wait_for()
            assert page.evaluate("document.documentElement.scrollWidth") <= width, (width, path)
    for width in [320, 375, 768, 1024, 1440]:
        page.set_viewport_size({"width": width, "height": 900})
        page.goto(base + "/menu")
        card = page.get_by_role("button", name="View The K Classic", exact=True)
        card.wait_for()
        photo = card.locator("img").first
        box = photo.bounding_box()
        assert box and abs(box["width"] - box["height"]) <= 2, (width, box)
        filters = page.get_by_label("Menu category filters")
        pills = filters.get_by_role("button").all()
        positions = [pill.bounding_box()["y"] for pill in pills]
        assert max(positions) - min(positions) < 2, (width, positions)
        if width == 375:
            assert filters.evaluate("(el) => el.scrollWidth > el.clientWidth")
            filters.evaluate("(el) => { el.scrollLeft = el.scrollWidth; }")
            filters.get_by_role("button", name="Drinks", exact=True).click()
            page.get_by_text("1 meals", exact=True).wait_for()
        assert page.evaluate("document.documentElement.scrollWidth") <= width
    # Capture both responsive layouts, while the admin has actual order data.
    for name, path, marker in [("customer", "/", "Browse by food type"), ("admin", "/admin", "Restaurant overview")]:
        for device, width, height in [("desktop", 1440, 900), ("mobile", 375, 812)]:
            page.set_viewport_size({"width": width, "height": height})
            page.goto(base + path)
            page.get_by_text(marker, exact=True).wait_for()
            page.screenshot(path=f".artifacts/screenshots/{name}-{device}.png")
    for device, width, height in [("desktop", 1440, 900), ("mobile", 375, 812)]:
        page.set_viewport_size({"width": width, "height": height})
        for name, path, marker in [
            ("menu", "/menu", "Explore our menu"),
            ("profile", "/profile", None),
            ("edit-profile", "/edit-profile", "Manage your name and contact details.")
        ]:
            page.goto(base + path)
            if marker is None:
                page.get_by_test_id("account-workspace").wait_for()
            else:
                page.get_by_text(marker, exact=True).wait_for()
            page.screenshot(path=f".artifacts/screenshots/{name}-{device}.png")
    # Verify both sides require confirmation and cancel keeps the session active.
    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto(base + "/admin")
    page.get_by_text("Restaurant overview", exact=True).wait_for()
    page.get_by_role("button", name="Sign out", exact=True).click()
    page.get_by_text("Are you sure you want to sign out of the admin workspace?").wait_for()
    page.get_by_role("button", name="Cancel", exact=True).click()
    page.get_by_text("Are you sure you want to sign out of the admin workspace?").wait_for(state="hidden")
    page.get_by_text("Restaurant overview", exact=True).wait_for()
    page.get_by_role("button", name="Sign out", exact=True).click()
    page.get_by_role("button", name="Yes, sign out", exact=True).click()
    page.get_by_text("Restaurant workspace", exact=True).wait_for()
    page.get_by_text("Signed out successfully.", exact=True).wait_for()
    # Start a new browser process, since constrained Chromium's single-process
    # mode can share localStorage across browser contexts.
    browser.close()
    browser = playwright.chromium.launch(
        executable_path=executable,
        args=["--no-sandbox", "--disable-dev-shm-usage", "--single-process", "--no-zygote"],
    )
    guest = browser.new_page(viewport={"width": 375, "height": 812})
    guest.on("pageerror", lambda error: errors.append(str(error)))
    guest.goto(base)
    guest.get_by_role("button", name="Order now", exact=True).wait_for()
    assert guest.get_by_role("button", name="Explore menu", exact=True).count() == 0
    guest.get_by_role("button", name="Order now", exact=True).click()
    guest.get_by_role("button", name="View The K Classic").click()
    guest.get_by_role("button", name="Add to cart · R89.00").click()
    guest.get_by_text("Added to your cart.", exact=True).wait_for()
    guest.get_by_label("Edit The K Classic").click()
    guest.get_by_text("Extra cheese", exact=True).click()
    guest.get_by_role("button", name="Update cart · R99.00").click()
    guest.get_by_text("Cart updated.", exact=True).wait_for()
    guest.get_by_role("button", name="Increase quantity").click()
    guest.get_by_text("R198.00", exact=True).first.wait_for()
    guest.get_by_label("Remove The K Classic").click()
    guest.get_by_text("Your cart is empty", exact=True).wait_for()
    guest.get_by_text("Item removed from cart.", exact=True).wait_for()
    guest.get_by_role("button", name="Explore menu", exact=True).click()
    guest.get_by_role("button", name="View Golden Loaded Fries").click()
    guest.get_by_role("button", name="Add to cart · R49.00").click()
    guest.get_by_text("Clear cart", exact=True).click()
    guest.get_by_role("button", name="Clear cart", exact=True).click()
    guest.get_by_text("Your cart is empty", exact=True).wait_for()
    guest.get_by_text("Cart cleared.", exact=True).wait_for()
    guest.get_by_label("Profile", exact=True).click()
    guest.get_by_text("New here? Create an account", exact=True).click()
    for label,value in [("Name","Mobile"),("Surname","Tester"),("Contact number","0711234567"),("Delivery address","Test Street"),("Email","mobile-registration@example.test"),("Password","StrongPassword123!")]:
        guest.get_by_label(label, exact=True).fill(value)
    guest.get_by_role("button", name="Create account").click()
    guest.get_by_text("Browse by food type", exact=True).wait_for()
    guest.get_by_label("Profile", exact=True).click()
    guest.get_by_text("Mobile Tester", exact=True).wait_for()
    guest.get_by_role("button", name="Favourites", exact=True).click()
    guest.get_by_text("No favourites yet", exact=True).wait_for()
    guest.get_by_role("button", name="Go back", exact=True).click()
    # The account overview has one personal information entry, not a duplicate edit button.
    assert guest.get_by_role("button", name="Edit profile", exact=True).count() == 0
    guest.get_by_role("button", name="Personal information", exact=True).click()
    guest.get_by_label("Email", exact=True).wait_for()
    assert not guest.get_by_label("Email", exact=True).is_editable()
    assert guest.get_by_label("Email", exact=True).input_value() == "mobile-registration@example.test"
    guest.get_by_label("Name", exact=True).fill("Updated")
    guest.get_by_role("button", name="Save changes").click()
    guest.get_by_text("Profile updated successfully.").wait_for()
    guest.get_by_text("Updated Tester", exact=True).wait_for()
    guest.get_by_role("button",name="Sign out",exact=True).click()
    guest.get_by_text("Are you sure you want to sign out of your account?").wait_for()
    guest.screenshot(path=".artifacts/screenshots/logout-mobile.png")
    guest.get_by_role("button",name="Cancel",exact=True).click()
    guest.get_by_text("Are you sure you want to sign out of your account?").wait_for(state="hidden")
    guest.get_by_text("Updated Tester", exact=True).wait_for()
    guest.get_by_role("button",name="Sign out",exact=True).click()
    guest.get_by_text("Are you sure you want to sign out of your account?").wait_for()
    guest.get_by_role("button",name="Yes, sign out",exact=True).click()
    guest.get_by_text("Browse by food type").wait_for()
    guest.get_by_text("Signed out successfully.", exact=True).wait_for()
    guest.get_by_text("Signed out successfully.", exact=True).wait_for(state="hidden", timeout=6000)
    assert not errors, errors
    print("Passed: save/remove favourites, reload persistence, reorder with existing cart, private favourites, customer checkout, cash on delivery, admin order update, menu CRUD, restaurant management, 10 responsive views, guest cart edit/remove/clear, registration, profile edit, sign-out, no JavaScript errors.")
    browser.close()
