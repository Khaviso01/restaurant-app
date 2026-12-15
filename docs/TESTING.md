# Testing checklist

Use a private isolated database. Never run automated ordering or admin mutations
against the live restaurant. Register customers normally and configure private
admin credentials. There are no shared demo logins. Without a Paystack secret, checkout offers only cash on delivery. The legacy simulator is opt-in for regression tests.

| Area | Check |
|---|---|
| Guest | Menu, search, categories, item details and quick-add |
| Cart | Side/drink/extras, quantity, edit/remove/clear, server-calculated totals |
| Authentication | Signup without payment method, eye toggle, login, duplicate email, confirmed logout |
| Recovery | Generic email request response, valid/invalid/expired links, matching passwords, one-time use, previous sessions revoked, password-changed email |
| Profile | Read-only email, update personal information and default delivery address |
| Checkout | Authentication guard, address change, Paystack approval/decline/verification, cash on delivery, duplicate-submit protection, order-confirmation email |
| Orders | Accurate receipt, saved snapshots, customer ownership, collapsed history, favourites and reordering |
| Admin | Private login, role authorization, menu CRUD, settings, fulfilment, record cash after delivery, one delivered-order revenue metric, accurate delivery date and payment status |
| Responsive | 320, 375, 768, 1024 and 1440px; Geist, no horizontal overflow, category pills scroll |
| Native | Verify Android/iOS on actual devices before distributing an APK |

## Automated verification

`npm test` checks the API, isolated SQLite data, Paystack verification and signed webhooks with a mocked gateway, auth and email flows with an
injected in-memory mail transport, APK downloads, and favourites/migration, as well as the delivered-order revenue calculation.
PostgreSQL integration requires an empty disposable `TEST_DATABASE_URL`.
`npm run typecheck` checks both Expo TypeScript applications.
`npm run build` creates both web exports.

For browser testing install Python Playwright and Chromium. Use two terminals
and a temporary email-capture file; do not use the production email provider:

```bash
export FEASTS_EMAIL_CAPTURE=/tmp/feasts-email-test.jsonl
node tests/email-test-server.mjs
```

```bash
export FEASTS_EMAIL_CAPTURE=/tmp/feasts-email-test.jsonl
python tests/auth_email_smoke.py
```

The fixture uses its own disposable database and intercepts every email. It does
not send any actual emails. On Windows set environment variables with
`$env:FEASTS_EMAIL_CAPTURE = "$env:TEMP\\feasts-email-test.jsonl"`.
Set `CHROMIUM_PATH` if necessary. Generated screenshots are temporary verification artifacts, stored outside the repository or in the ignored `.artifacts/` folder. Delete the capture file after the test because
it contains temporary test tokens. With the real provider configured, manually
verify a reset email and order receipt in a mailbox you control before launch.


For a browser-only Paystack integration test with no real transactions, set
`ENABLE_MOCK_PAYSTACK=true` before starting the fixture and then run
`python tests/paystack_smoke.py`. It checks redirect, failure recovery,
success, delivered-order revenue and responsive checkout. Do not enable
the fixture on a deployed service. Test the actual Paystack hosted page with a
private test-mode key before activating live mode.
