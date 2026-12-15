# Feasts at K

A responsive restaurant ordering application and independent administration dashboard. Built with React Native, Expo, TypeScript, Redux Toolkit and a Node.js API; both apps share a PostgreSQL database in production and SQLite during local development.

## Getting started

Use **Node.js 24 LTS** (minimum 22.13). The shipping repository contains source files and dependency lockfiles, not installed packages or generated web exports.

From the project root:

```powershell
Copy-Item .env.example .env
notepad .env
npm run setup
npm run build
npm start
```

Enter your own admin email and strong unique password in `.env` before starting. The initial admin is created once; changing the environment variable does not reset an existing account. Keep the server terminal open.

| Application | Local URL |
|---|---|
| Customer | http://localhost:3000 |
| Admin | http://localhost:3000/admin |
| API health | http://localhost:3000/api/health |

Windows users can double-click `Start Feasts at K.bat` after configuring `.env`. The launcher installs and builds the apps if required. After source changes, rerun `npm run build` and restart the server.

**Updating an existing installation:** preserve your private `.env`, `.git` and `data/` directory. Back up the database before any upgrade; user accounts, menu changes, favourites and orders are not part of the source archive.

## Features

### Customer
- Browse and search category-based menus with food photos, descriptions and prices.
- Quick-add meals or customise sides, extras, drinks and ingredients.
- Persist the cart, edit quantities and options, remove items or clear the cart.
- Register, sign in, recover a password and update personal information.
- Check out using Paystack hosted card payments or cash on delivery.
- Receive order confirmation emails, review order history and reorder favourites.

### Administrator
- Private, role-protected admin workspace.
- Manage food items, menu availability, customisation groups and restaurant information.
- Update order fulfilment status and record cash payments after deliveries.
- One revenue total and chart based on delivered orders, order status and popular meals.

## Configuration

Copy `.env.example` to `.env` in the root. Configure values privately.

| Variable | Purpose |
|---|---|
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Initial private admin account |
| `DATABASE_URL` | PostgreSQL connection string; omit locally to use SQLite |
| `APP_PUBLIC_URL` | Origin used for links and Paystack callbacks; local example: http://localhost:3000 |
| `RESEND_API_KEY`, `EMAIL_FROM` | Transactional email API key and verified sender |
| `PAYSTACK_SECRET_KEY` | Private Paystack secret key; blank enables cash on delivery only |
| `PAYSTACK_MODE` | Start with `test`; live mode requires an approved account and HTTPS |
| `PAYSTACK_WEBHOOK_SECRET` | Separate webhook signing secret when provided by Paystack |
| `ENABLE_TEST_PAYMENTS` | Include sandbox orders during development; disable for live operations |

Do not commit actual environment files, secrets, signing keys or database backups. No real credentials or customer records are shipped.

### Payments

Create or select Feasts at K in your [Paystack dashboard](https://dashboard.paystack.com/) and copy its test secret key from API Keys & Webhooks. Set `PAYSTACK_MODE=test` and `APP_PUBLIC_URL=http://localhost:3000` for local development. Restart the server.

A customer chooses card payment at checkout, enters card details securely on Paystack's hosted page and returns to the app. The server checks the transaction reference, amount, currency, mode and customer email before creating the paid order. Failed payments retain the cart. Use the [Paystack test payment guide](https://paystack.com/docs/payments/test-payments/) for test credentials. Never enter real cards in sandbox mode.

Revenue equals the value of delivered orders, including delivery fees. It does not represent net payment settlements; payment records remain separate and accurately identify their payment mode.

When hosted, configure the callback origin and `https://YOUR-DOMAIN/api/paystack/webhook` in Paystack. Signed webhooks are verified and successful transactions are confirmed using the transaction API. Live mode requires a corresponding live secret key and an HTTPS public origin. Resolve pending transactions before switching modes. Refunds and chargebacks must currently be reconciled in the provider dashboard; automated refunds are not implemented.

### Email and authentication

[Resend](https://resend.com/) handles order confirmations and password reset emails. Verify your sending domain and use a private API key. If email is not configured locally, the outbox queues order messages, and password recovery reports that email is unavailable. Reset tokens are single-use, hashed and expire after 30 minutes. Resetting a password revokes existing sessions.

## Architecture

```text
feasts-at-k/
  client/                // Customer Expo app (Android, iOS and web)
    app/                 // Expo Router routes
    src/                 // Components, screens, hooks, services, Redux, theme, types
    assets/              // Food photography and app preview
  admin/                 // Independent React Native Web dashboard
    src/                 // Components, screens, navigation, API services, charts
    assets/              // Admin food previews
  server/                // HTTP API, database, payment and email services
  downloads/             // Signed Android APK release, when available
  docs/                  // Design specification, deployment guide, verification
  tests/                 // Verification scripts and isolated browser fixtures
  Dockerfile             // Multi-stage deployment build
  render.yaml            // Render service configuration
  .env.example           // Safe environment template
```

The two apps have their own dependency lockfiles and may be developed independently. The API validates prices, quantities, option selections, payment transactions and role permissions; all money is stored as integer cents. PostgreSQL and SQLite share an automatically created schema.

`node_modules/`, `dist/`, `.expo/`, `data/` and verification output are generated as needed and deliberately excluded from source control.

## React Native development

After setup and starting the API, copy `client/.env.example` to `client/.env` and set `EXPO_PUBLIC_API_URL` to the API address reachable by the device. Use `http://10.0.2.2:3000` on Android emulator, `http://localhost:3000` on a local web or iOS simulator, or your computer's LAN address on a physical device.

```bash
npm run dev:client
npm run dev:admin
```

The admin dev web server runs on port 8082. For hosted same-origin browser exports, leave `EXPO_PUBLIC_API_URL` unset. Rebuild and sign a native APK with the actual public HTTPS API address before adding it to the [Android downloads folder](downloads/README.md). No signed APK is included yet.

## Design and quality

- [Design specification](docs/design.html) — visual system, screen concepts, and flows.
- [Verification checklist](docs/TESTING.md) — API, browser and device checks.
- [Geist font licence](docs/GEIST-LICENSE.txt).

```bash
npm test
npm run typecheck
npm run build
```

The layout is responsive across mobile, tablet and desktop. Reusable components use shared design tokens and Geist typography. Browser checks run against isolated fixtures; do not use the live restaurant database for automated verification.

## Deployment

Follow the [Render + Neon deployment guide](docs/HOSTING.md). Render installs locked dependencies, builds both web apps inside Docker, and runs the API in one service. Set production credentials in Render's private environment settings; never bundle them into either frontend.

Before opening the restaurant to customers, verify business details, menu prices, payment verification and the email domain, persistent database, backups, privacy/terms, and actual-device downloads. Activate real payments only when approved by the provider and verified end-to-end. Confirm that existing fulfilment and payment operations fit the restaurant's workflow.

For assignment submission, provide your GitHub repository URL, deployed customer and admin URLs, and design link.
