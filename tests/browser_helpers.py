"""Create private test-only accounts in a disposable fixture database."""
from uuid import uuid4

def new_customer():
    return {"email":f"customer-{uuid4().hex}@example.test","password":"BrowserPass123!",
            "name":"Test","surname":"Customer","phone":"0711234567","address":"12 Test Street, Polokwane"}

def sign_in_customer(page, base, credentials=None):
    if credentials is None:
        credentials = new_customer()
        response = page.request.post(base + "/api/register", data=credentials)
        assert response.ok, response.text()
    page.get_by_label("Email", exact=True).fill(credentials["email"])
    page.get_by_label("Password", exact=True).fill(credentials["password"])
    page.get_by_role("button", name="Sign in", exact=True).last.click()

def sign_in_admin(page):
    page.get_by_label("Admin email", exact=True).fill("staff@example.test")
    page.get_by_label("Password", exact=True).fill("StrongStaff123!")
    page.get_by_role("button", name="Sign in as admin", exact=True).click()
