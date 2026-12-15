"""Verify one revenue total and one chart from delivered orders, regardless of payment method."""
import os
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("FEASTS_BASE_URL", "http://localhost:3000")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"), args=["--no-sandbox", "--disable-dev-shm-usage"])
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base + "/admin")
    page.get_by_label("Admin email", exact=True).fill("staff@example.test")
    page.get_by_label("Password", exact=True).fill("StrongStaff123!")
    page.get_by_role("button", name="Sign in as admin", exact=True).click()
    revenue = page.get_by_test_id("revenue-total")
    expect(revenue).to_have_text("R0.00")
    expect(page.get_by_text("Revenue", exact=True)).to_be_visible()
    expect(page.get_by_text("Test revenue", exact=True)).to_have_count(0)
    expect(page.get_by_role("button", name="Test", exact=True)).to_have_count(0)
    expect(page.get_by_role("button", name="Collected", exact=True)).to_have_count(0)
    registration = page.request.post(base + "/api/register", data={"name": "Revenue", "surname": "Customer", "email": f"revenue-{uuid4().hex}@example.test", "password": "StrongPassword123!", "phone": "0711234567", "address": "Test address"})
    assert registration.ok, registration.text()
    token = registration.json()["token"]
    sign_in = page.request.post(base + "/api/login", data={"email": "staff@example.test", "password": "StrongStaff123!"})
    assert sign_in.ok, sign_in.text()
    staff = {"Authorization": "Bearer " + sign_in.json()["token"]}

    def order(method, qty):
        data = {"requestId": str(uuid4()), "address": "Test address", "paymentMethod": method, "lines": [{"foodId": "burger", "quantity": qty, "selections": {"side": ["fries"]}}]}
        if method == "test-card":
            data["cardId"] = "test-visa"
        response = page.request.post(base + "/api/orders", data=data, headers={"Authorization": "Bearer " + token})
        assert response.ok, response.text()
        return response.json()

    def status(o, new_status):
        response = page.request.put(base + "/api/admin/orders/" + o["id"], data={"status": new_status}, headers=staff)
        assert response.ok, response.text()
        return response.json()

    card = order("test-card", 1)   # R114
    cash = order("cash-on-delivery", 2)  # R203
    cancelled = order("cash-on-delivery", 3)
    pending = order("test-card", 4)
    status(cancelled, "Cancelled")
    status(pending, "Out for delivery")
    page.get_by_role("button", name="Refresh", exact=True).click()
    expect(page.get_by_text("Revenue", exact=True)).to_be_visible()
    expect(revenue).to_have_text("R0.00")

    # Completing a paid card order increments the total automatically.
    assert status(card, "Delivered")["deliveredAt"]
    expect(revenue).to_have_text("R114.00", timeout=20000)
    assert status(cash, "Delivered")["deliveredAt"]
    expect(revenue).to_have_text("R317.00", timeout=20000)
    chart = page.get_by_test_id("revenue-chart")
    expect(chart.get_by_text("R317", exact=True)).to_be_visible()

    # Recording cash changes the payment record, not the delivered order value.
    response = page.request.put(base + "/api/admin/orders/" + cash["id"] + "/payment", data={"paid": True}, headers=staff)
    assert response.ok, response.text()
    page.get_by_role("button", name="Refresh", exact=True).click()
    expect(revenue).to_have_text("R317.00")

    # Both analytics routes use the same total and graph.
    page.get_by_role("button", name="Analytics", exact=True).click()
    expect(revenue).to_have_text("R317.00")
    expect(chart.get_by_text("R317", exact=True)).to_be_visible()
    expect(page.get_by_text("Test revenue", exact=True)).to_have_count(0)

    # If a delivery status is corrected, it is excluded until delivered again.
    assert "deliveredAt" not in status(card, "Preparing")
    expect(revenue).to_have_text("R203.00", timeout=20000)
    status(card, "Delivered")
    expect(revenue).to_have_text("R317.00", timeout=20000)
    for width in (320, 375, 768, 1440):
        page.set_viewport_size({"width": width, "height": 900})
        page.wait_for_timeout(350)
        assert page.evaluate("document.documentElement.scrollWidth") <= width, width
    assert not errors, errors
    browser.close()
print("Passed: one delivered-order revenue, card and cash combined, status correction, chart, automatic refresh and responsive layout.")
