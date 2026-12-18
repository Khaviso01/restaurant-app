# Feasts at K

**A full-stack restaurant ordering application and administration dashboard.**

Feasts at K allows customers to discover meals, customise their orders, check out, track order fulfilment and reorder their favourites. A separate, role-protected administration dashboard enables restaurant staff to manage the menu, upload food photographs, update order statuses and monitor delivered-order revenue.

The project uses React Native and Expo for the customer application and React Native Web for the administration dashboard. Both applications communicate with a shared Node.js REST API, backed by PostgreSQL in production or SQLite for local development. Google OAuth/OpenID Connect complements email-and-password authentication for customers, Paystack handles hosted card checkout, and Resend delivers transactional emails.

# Application Preview

<img src="./client/assets/feasts-at-k-preview.png" width=500>

## Table of contents

- [Project links and design resources](#project-links-and-design-resources)
- [Features](#features)
- [How the application works](#how-the-application-works)
- [Technology stack](#technology-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Google OAuth authentication](#google-oauth-authentication)
- [Database and image persistence](#database-and-image-persistence)
- [Expo development](#expo-development)
- [Building the Android APK](#building-the-android-apk)
- [Payments and transactional emails](#payments-and-transactional-emails)
- [API overview](#api-overview)
- [Testing and verification](#testing-and-verification)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Security and maintenance](#security-and-maintenance)

## Project links and design resources

### Application and repository

| Resource | Link |
| --- | --- |
| GitHub repository | [View source code](https://github.com/Khaviso01/restaurant-app) |
| Deployed customer website | [Open Feasts at K](PASTE_CUSTOMER_WEBSITE_URL_HERE) |
| Deployed admin dashboard | [Open admin dashboard](PASTE_ADMIN_DASHBOARD_URL_HERE) |
| Android APK | [Download Android application](PASTE_ANDROID_APK_URL_HERE) |

The admin dashboard requires authorised staff credentials. Configure the initial administrator through the private root `.env` file (or Render's environment settings), not this README. For assessment, provide authorised reviewers with temporary access privately, and revoke or rotate it afterwards.

### Figma designs

| Design deliverable | Link |
| --- | --- |
| Information architecture | [View information architecture](PASTE_FIGMA_INFORMATION_ARCHITECTURE_URL_HERE) |
| User flow diagrams | [View user flows](PASTE_FIGMA_USER_FLOW_URL_HERE) |
| Moodboard and visual direction | [View moodboard](PASTE_FIGMA_MOODBOARD_URL_HERE) |
| Mobile wireframes | [View mobile wireframes](PASTE_FIGMA_MOBILE_WIREFRAMES_URL_HERE) |
| Tablet wireframes | [View tablet wireframes](PASTE_FIGMA_TABLET_WIREFRAMES_URL_HERE) |
| Desktop wireframes | [View desktop wireframes](PASTE_FIGMA_DESKTOP_WIREFRAMES_URL_HERE) |
| Interactive prototype | [Open interactive Figma prototype](PASTE_FIGMA_PROTOTYPE_URL_HERE) |

### Google Drive

| Resource | Link |
| --- | --- |
| Project documentation and submission folder | [Open Google Drive folder](PASTE_GOOGLE_DRIVE_FOLDER_URL_HERE) |
| Project report | [View project report](PASTE_GOOGLE_DRIVE_REPORT_URL_HERE) |
| Presentation | [View presentation](PASTE_GOOGLE_DRIVE_PRESENTATION_URL_HERE) |
| Application demonstration video | [Watch demonstration](PASTE_GOOGLE_DRIVE_DEMO_VIDEO_URL_HERE) |
| Android build or additional evidence (optional) | [View application build](PASTE_GOOGLE_DRIVE_APK_URL_HERE) |

Only share files intended for assessment or public viewing. Do not share private environment files, database exports, signing credentials or customer information.

## Features

### Customer application

- **Menu discovery:** Browse available meals, search by name or ingredients, filter by food category and view item descriptions, photographs and prices.
- **Meal customisation:** Select required and optional choices, such as sides, toppings, drinks, extras and ingredients.
- **Shopping cart:** Quick-add items, adjust quantities, customise meals, remove items or clear the cart. Cart state persists on the device.
- **Account management:** Register with email and password, sign in, sign out, recover a forgotten password and update personal information and delivery details.
- **Google OAuth:** Use **Continue with Google** on both authentication screens. New customers finish registration with required delivery/contact details; returning customers sign into the same account. Existing email-and-password customers can connect their Google identity after proving account ownership with their existing password.
- **Checkout:** Review the basket, confirm delivery information and choose an available payment method.
- **Payments:** Use Paystack hosted card checkout when configured, or cash on delivery.
- **Order management:** View order confirmations, fulfilment status and previous orders under the account area.
- **Favourite orders:** Save previous orders as favourites and reorder them.
- **Transactional email:** Receive order confirmation and password recovery emails when Resend is configured.
- **Responsive design:** Customer web layouts adapt to phone, tablet and desktop screen sizes. The customer project also targets Android and iOS using Expo.

### Administration dashboard

- **Private access:** Staff sign in with an administrator account. Administrative API operations require the administrator role.
- **Menu management:** Add, edit, delete and change the availability of food items; manage categories, prices, descriptions and meal customisation options.
- **Direct photo uploads:** Choose JPG, PNG or WebP images from the administrator's device, preview them, replace existing photographs and save them with the meal.
- **Persistent image storage:** Store uploaded photos in the shared database instead of requiring manually hosted image URLs.
- **Order fulfilment:** View customer orders and update their statuses.
- **Cash collection:** Record cash payment after a delivered order has actually been paid for.
- **Analytics:** View delivered-order revenue, order information, daily revenue trends and popular meals.
- **Restaurant settings:** Update restaurant details, contact information and configurable delivery fees.

## How the application works

### Customer ordering workflow

1. A customer opens the website or installed app and browses the available menu.
2. The customer adds meals to their cart and, where applicable, chooses sides, extras and other options.
3. The customer opens the shopping cart to review quantities, choices and prices.
4. At checkout, the customer signs in or creates an account if necessary, using email/password or Google when configured. The Google flow returns the customer to checkout when checkout initiated authentication.
5. The customer confirms their delivery details and payment method.
6. The server validates the current menu prices, availability, quantities and customisation selections. It calculates the order total and delivery fee in integer cents rather than trusting a total supplied by the frontend.
7. For card payments, the customer completes payment on Paystack's hosted page. The backend verifies the transaction before creating the paid order. For cash on delivery, the backend creates an order without collecting an online payment.
8. The customer receives an order confirmation screen and, when configured, a confirmation email.
9. The customer can revisit their order history, review the current order status, save an order as a favourite or start a new order using an earlier one.

### Google sign-in and registration workflow

1. The customer chooses **Continue with Google** on the sign-in or registration screen.
2. The API creates a short-lived OAuth flow and directs the customer to Google's account selection and consent screen.
3. Google redirects the browser to the API callback. The server exchanges the authorization code, verifies Google's signed identity token and validates the flow.
4. If the Google identity already belongs to a customer, the customer signs in to their existing account, preserving order history and favourites.
5. If the email is already registered with a password, the customer must enter that account's password before linking Google. The application does not automatically link accounts based on matching email addresses.
6. A new customer completes the required first name, surname, contact number and delivery address. Google provides available name and verified email information; the customer does not need to create a password. The API then creates the customer account and session.
7. New customers normally return to Home; authentication initiated at checkout resumes checkout. Customer Google authentication never grants administrator access.

The same application session and profile model are used for both authentication methods. Traditional email/password login and password recovery remain available. On an installed native app, the external browser shows **Open Feasts at K** to return to the application and finish signing in.

### Administrator workflow

1. An administrator signs in at the separate admin dashboard.
2. Within **Food menu**, staff can add or edit a food item, upload its photograph, set prices and configure meal options.
3. Saving a food item updates the shared database. The customer application retrieves the updated catalogue the next time it fetches menu data.
4. Staff review incoming orders and update their fulfilment status.
5. When food has been delivered, staff mark the order as delivered. For cash on delivery, staff confirm payment only after receiving the cash.
6. The analytics dashboard calculates one revenue total based on delivered orders, including delivery fees.

The supported order statuses are:

```text
Pending → Preparing → Out for delivery → Delivered
```

Cancelled orders are excluded from delivered-order revenue. Eligibility for status changes is governed by the API.

### How the customer and admin applications communicate

```mermaid
flowchart TD
    C["Customer app / website"] -->|Catalogue, accounts, orders| API["Node.js REST API"]
    A["Admin web dashboard"] -->|Menu changes, images, fulfilment| API
    API <-->|Read and write| DB[("PostgreSQL / SQLite")]
    C -->|Google account selection| G["Google OAuth / OpenID Connect"]
    G -->|Authorization code callback| API
    API <-->|Code exchange and identity verification| G
    API -->|Initialise and verify payments| P["Paystack"]
    P -->|Signed payment webhooks| API
    API -->|Transactional emails| R["Resend"]
    R -->|Receipts and password reset emails| U["Customer inbox"]
```

Both applications share the same API and database. An administrator's changes do not require a new application build: customers see changes when their catalogue is refreshed or fetched again. This is not a real-time push-notification system; a customer may need to refresh the page or reopen the menu.

## Technology stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Customer frontend | React Native, Expo SDK 54, Expo Router, React Native Web | Cross-platform application and navigation |
| Admin frontend | React Native Web, Expo SDK 54, TypeScript | Independent browser-based administration interface |
| Programming languages | TypeScript, JavaScript (.mjs), SQL | Application logic, API and database operations |
| State management | Redux Toolkit, React Redux | Shared application state |
| Local client storage | AsyncStorage | Persist supported client-side state |
| UI design | Geist body typography, Bebas Neue display-heading styling, Lucide icons, reusable components | Consistent and responsive visual system |
| Backend | Node.js REST API | Business logic, authentication, payment verification and data access |
| Authentication | Email/password and Google OAuth 2.0 / OpenID Connect | Customer authentication, secure account linking and persistent sessions |
| Database | PostgreSQL (Neon) or SQLite | Persistent relational storage |
| Payments | Paystack | Hosted card checkout and transaction verification |
| Email | Resend | Order confirmations and account recovery |
| Hosting | Docker, Render, Neon | Web application, API and database deployment |
| Design | Figma | Wireframes, user flows, information architecture and prototypes |
| Version control | Git and GitHub | Source control and collaboration |

## Project structure

The repository contains two independent Expo projects, rather than a single Expo application at its root.

```text
restaurant-app/
├── client/                    # Customer Expo application
│   ├── app/                   # Expo Router routes (including google-return.tsx)
│   ├── assets/                # Branding, food photos, backgrounds and app preview
│   ├── src/
│   │   ├── components/        # Reusable UI and feature components
│   │   ├── screens/           # Customer screens
│   │   ├── hooks/             # Shared React hooks
│   │   ├── services/          # API requests and service logic
│   │   ├── store/             # Redux state management
│   │   ├── theme/             # Typography, colours and styles
│   │   ├── types/             # TypeScript models and interfaces
│   │   └── utils/             # General utility functions
│   ├── app.json              # Customer Expo configuration
│   ├── .env.example          # Public API URL template
│   ├── package.json
│   └── package-lock.json
├── admin/                     # Administrative web application
│   ├── assets/
│   ├── src/                   # Screens, components, navigation and services
│   ├── app.json
│   ├── .env.example
│   ├── package.json
│   └── package-lock.json
├── server/                    # Node.js API and database services
│   ├── index.mjs              # HTTP server and API routing
│   ├── database.mjs           # SQLite/PostgreSQL adapter and schema
│   ├── google-oauth.mjs       # Google authorization code exchange and token verification
│   ├── menu-images.mjs        # Image validation and storage helpers
│   ├── migrate-sqlite.mjs     # Optional SQLite-to-PostgreSQL migration
│   ├── paystack.mjs           # Paystack integration
│   ├── payment-service.mjs    # Payment initialisation and verification
│   ├── email.mjs              # Transactional email delivery
│   └── *.test.mjs             # Backend automated tests
├── downloads/                 # Published Android APK, when available
├── docs/                      # Design documentation, testing and hosting guides
├── tests/                     # Analytics and browser verification (including Google OAuth)
├── .env.example               # Private backend configuration template
├── .gitignore
├── Dockerfile                 # Multi-stage web deployment
├── render.yaml                # Render Blueprint
├── package.json               # Root scripts and backend dependencies
├── package-lock.json
├── Start Feasts at K.bat       # Optional Windows launcher
└── README.md
```

Google authentication is implemented in `client/src/services/googleAuth.ts`, `client/src/screens/GoogleReturnScreen.tsx`, the shared authentication screen and `client/src/components/common/GoogleButton.tsx`, with server-side logic in `server/google-oauth.mjs`.

Generated folders such as `node_modules/`, `dist/`, `.expo/`, `data/` and test artifacts are not part of the source distribution. Keep your existing private database and configuration when updating the repository.

## Getting started

### Prerequisites

- [Git](https://git-scm.com/downloads).
- [Node.js](https://nodejs.org/) — Node.js 24 LTS is recommended; the backend requires version 22.13 or later.
- npm, which is installed with Node.js.
- A code editor such as Visual Studio Code.
- A modern web browser.
- Optional: a Neon PostgreSQL project, Resend account, Paystack account and Google Cloud project for configured integrations.
- Optional: an Expo account, compatible Expo Go installation or Android emulator for mobile testing.

Verify the installation:

```powershell
git --version
node --version
npm --version
```

### Step 1 — Clone the repository

Open PowerShell or the VS Code terminal in the directory where you want to save the project. Run:

```powershell
git clone https://github.com/Khaviso01/restaurant-app.git
cd restaurant-app
```

To open the cloned folder in Visual Studio Code (if the VS Code command-line launcher is installed):

```powershell
code .
```

The `git clone` command downloads the repository, and `cd restaurant-app` moves you into its root directory. If the repository is private, authenticate with a GitHub account that has access. If you already have the project, open your existing repository instead.

Run the remaining setup commands from the repository root.

### Step 2 — Configure the backend

From the root of the repository, create a local environment file if one does not already exist:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Enter a private administrator email address and strong, unique password. For a quick local start, leave optional integrations blank and use the local SQLite database. To use the hosted database locally, configure the Neon connection string as described below.

The initial administrator is created during database initialisation. Changing the environment password after an account already exists does not reset that existing account. Use the supported password recovery flow or an authorised account-maintenance procedure to change an existing password.

### Step 3 — Install dependencies

From the project root run:

```powershell
npm run setup
```

This installs locked dependencies for the Node.js backend, the client Expo app and the admin Expo app. You do not need to install a `dist` folder: it is generated by the build command.

### Step 4 — Build the web applications

```powershell
npm run build
```

This runs the Expo web export for both applications and creates `client/dist/` and `admin/dist/`.

For a same-origin web build served by Node.js, leave `EXPO_PUBLIC_API_URL` unset in the app environment files. Remove or comment out any local-development API URL in `client/.env` and `admin/.env` before exporting for deployment.

### Step 5 — Start the backend

```powershell
npm start
```

Wait for the server to report that Feasts at K is running. Keep the terminal open while using the application.

| Application | Local address |
| --- | --- |
| Customer website | [http://localhost:3000](http://localhost:3000) |
| Administrator dashboard | [http://localhost:3000/admin](http://localhost:3000/admin) |
| API health check | [http://localhost:3000/api/health](http://localhost:3000/api/health) |
| Public catalogue JSON | [http://localhost:3000/api/catalog](http://localhost:3000/api/catalog) |

Customers can register through the website with email/password or choose Google after configuring OAuth. The administrator uses the private credentials configured in the root environment file. See [Google OAuth authentication](#google-oauth-authentication) for provider setup.

On Windows, `Start Feasts at K.bat` can also install and build the applications if required and start the server after configuration.

### When do changes require a rebuild?

| Change | Required action |
| --- | --- |
| Add food, change a price, replace a photo or edit menu availability through admin | Refresh or refetch the customer catalogue; no rebuild |
| Update an order or restaurant setting through admin | Refresh the relevant view; no rebuild |
| Change frontend source code or bundled assets | Expo development reload, or run `npm run build` for the Node-served website |
| Change server code or backend environment variables | Stop and restart Node.js |
| Change the API address embedded in an installed APK | Rebuild and reinstall the APK |

After frontend source edits, stop the old production-style server, run `npm run build`, and restart it with `npm start`. For frequent frontend edits, use the Expo development workflow below.

## Environment variables

Copy the provided root `.env.example` to `.env`. The following is an illustrative **local-development** configuration. Replace the administrator values before starting the server.

```dotenv
ADMIN_EMAIL=your-private-admin-email@example.com
ADMIN_PASSWORD=REPLACE_WITH_A_STRONG_UNIQUE_PASSWORD
APP_PUBLIC_URL=http://localhost:3000
# Uncomment and replace this only when using PostgreSQL:
# DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=verify-full
RESEND_API_KEY=
EMAIL_FROM=
# Google OAuth (optional; server-side only)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
# GOOGLE_OAUTH_WEB_ORIGIN=http://localhost:8081
PAYSTACK_SECRET_KEY=
PAYSTACK_MODE=test
PAYSTACK_WEBHOOK_SECRET=
ENABLE_TEST_PAYMENTS=true
ENABLE_LEGACY_TEST_CARDS=false
REQUIRE_DATABASE_URL=false
REQUIRE_EMAIL=false
```

| Variable | Description |
| --- | --- |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Create the initial private administrator account. |
| `DATABASE_URL` | Private PostgreSQL connection string. Leave unset locally to use SQLite. |
| `REQUIRE_DATABASE_URL` | Set to `true` in production to prevent accidental fallback to local SQLite. |
| `APP_PUBLIC_URL` | Origin used for email links, Paystack and Google OAuth callbacks. Use the actual deployed HTTPS origin in production. |
| `GOOGLE_CLIENT_ID` | Google Cloud OAuth Web application client ID. Leave blank with the client secret to disable Google authentication. |
| `GOOGLE_CLIENT_SECRET` | Private Google OAuth client secret; the API uses it for the authorization code exchange. Never expose it to either frontend. |
| `GOOGLE_OAUTH_WEB_ORIGIN` | Optional frontend return origin when the Expo web development server is separate from the backend (for example, `http://localhost:8081`). Omit for same-origin hosting. |
| `RESEND_API_KEY` | Private transactional email API key. |
| `EMAIL_FROM` | Sender address or name and address from a verified sending domain. |
| `REQUIRE_EMAIL` | Set to `true` if the service must refuse to start without email configuration. |
| `PAYSTACK_SECRET_KEY` | Private Paystack test or live secret key. If absent and the legacy simulator is disabled, checkout offers cash on delivery only. |
| `PAYSTACK_MODE` | `test` for development; `live` only for approved and verified live payments. |
| `PAYSTACK_WEBHOOK_SECRET` | Separate signing secret for the newer webhook signature format, where applicable. |
| `ENABLE_TEST_PAYMENTS` | Controls inclusion of sandbox orders in the admin workspace; keep disabled for live operations. Paystack test mode itself also permits sandbox orders. |
| `ENABLE_LEGACY_TEST_CARDS` | Optional simulated test-card mechanism; keep disabled for ordinary use. |
| `PORT` | Optional backend listening port, default `3000`. |
| `DB_PATH` | Optional path for the local SQLite database. |
| `ALLOWED_ORIGIN` | Optional allowed browser origin (CORS). Configure appropriately if the frontend and API are hosted separately. |

### Frontend environment

The customer and admin Expo projects each have their own `.env.example`. Their public API URL is configured using:

```dotenv
EXPO_PUBLIC_API_URL=http://localhost:3000
```

This is the API origin, **without** an additional `/api` at the end. The frontend service already appends that prefix.

Never put the PostgreSQL connection string, admin password, Resend key, Paystack secret, Google client secret or signing credentials in an `EXPO_PUBLIC_*` variable. Such values are embedded in the compiled frontend and are not private.

## Google OAuth authentication

Google sign-in is optional and is available only to customers. Both traditional forms retain their flat, responsive layout, password visibility control and email/password functionality.

### Step 1 — Register a Google Cloud OAuth client

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project for Feasts at K.
2. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview) and configure Branding, Audience and contact information. Choose **External** for an app intended for the public, rather than personal-only mode.
3. While testing, add permitted test users in the Audience settings if required by the selected configuration. Request only the standard `openid`, `email` and `profile` scopes; no broad Google API permissions are needed.
4. Open **Clients → Create client**, select **Web application**, and name the credential `Feasts at K OAuth`. The Node.js backend performs the code exchange, even for the installed customer application.
5. Under **Authorized redirect URIs**, add the exact callback for your local backend:

   ```text
   http://localhost:3000/api/auth/google/callback
   ```

6. Create the client and securely record the Client ID and Client Secret. This server-side flow does not require a JavaScript-origin entry for Google Identity Services. Store the secret outside the frontend and do not commit downloaded credential JSON.

### Step 2 — Configure the existing root environment

Add these values to `.env`, keeping the existing Neon, Paystack, Resend and administrator settings:

```dotenv
GOOGLE_CLIENT_ID=YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=YOUR_PRIVATE_GOOGLE_CLIENT_SECRET
APP_PUBLIC_URL=http://localhost:3000
```

Do not duplicate `APP_PUBLIC_URL`; update its existing value as needed. To disable Google sign-in, leave both Google variables empty. Providing only one causes startup to fail so a broken integration is not silently exposed.

### Step 3 — Start the application and test

```powershell
npm run build
npm start
```

Open [Sign in](http://localhost:3000/login) or [Sign up](http://localhost:3000/register). When the OAuth configuration is enabled, both screens display **Continue with Google**. Use an authorised test account, verify new-user profile completion, returning-user login, account linking and the checkout return flow.

When using Expo web fast refresh at `http://localhost:8081`, set `GOOGLE_OAUTH_WEB_ORIGIN=http://localhost:8081` in the root environment, then restart the API. Google's authorised callback still targets port 3000. The optional frontend return origin must exactly match the browser origin.

### Step 4 — Google OAuth in production and Android

Set both Google credentials in Render's private environment settings. Replace `APP_PUBLIC_URL` with the actual deployed HTTPS origin and register the corresponding Google redirect URI:

```text
https://YOUR-SERVICE.onrender.com/api/auth/google/callback
```

Remove the local `GOOGLE_OAUTH_WEB_ORIGIN` override for the same-origin hosted site. Complete applicable Google consent screen, publishing and verification requirements before admitting real customers.

For Android, embed the deployed HTTPS API address in the Expo build and install the updated APK or a development build. The app uses the custom `feastsatk` scheme; the OAuth callback prompts the customer to reopen Feasts at K, and the `google-return` route finishes authentication. Expo Go is not the supported environment for verifying this custom-scheme handoff. Test the actual end-to-end flow on an installed device before distribution.

### Security and persistence

The API uses an authorization-code exchange with PKCE, state and nonce validation, verifies the Google ID token signature and identity claims (including issuer, audience, expiration and verified email), and requires separate one-time handoff proofs. Flows expire after 15 minutes. Permanent account links use Google's stable subject identifier, not email alone. Google access and refresh tokens are not stored; the client receives the application's ordinary customer session after successful completion. Administrative roles are not issued through the Google customer flow.

See the official [Google OAuth web server documentation](https://developers.google.com/identity/protocols/oauth2/web-server) and [OpenID Connect guide](https://developers.google.com/identity/openid-connect/openid-connect).

## Database and image persistence

### Local development with SQLite

When `DATABASE_URL` is not configured and PostgreSQL is not required, the server uses the local SQLite database at `data/feasts.sqlite` by default. It creates the schema automatically and seeds the initial settings and menu when necessary.

The data directory is ignored by Git. Preserve it between runs if you want to keep local development accounts and orders.

### PostgreSQL with Neon

For persistent hosted data, configure the application to connect to [Neon](https://console.neon.tech/).

1. Create or select a Neon PostgreSQL project.
2. Select the intended branch, database and database role.
3. Copy its connection string from the connection settings, using the recommended secure TLS configuration.
4. Add the connection string to the root `.env` for local access, or to the private Render environment for production.
5. Start or restart the API with `npm start`.

The Node.js server automatically creates its tables on startup. No manual schema creation is required.

To check whether your local environment has a database URL without exposing the connection credentials:

```powershell
node --env-file=.env -e "console.log('DATABASE_URL configured:', Boolean(process.env.DATABASE_URL))"
```

In the Neon SQL Editor, list the application's tables:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
ORDER BY table_name;
```

The updated schema contains the following **13 application tables**, including the two Google OAuth tables:

| Table | Purpose |
| --- | --- |
| `users` | Registered customer and administrator accounts |
| `google_identities` | Permanent unique link between a verified Google subject and a customer account |
| `google_oauth_flows` | Short-lived OAuth state, PKCE/nonce data, handoff-proof hashes and temporary verified identity details |
| `sessions` | Authentication sessions |
| `password_resets` | Password recovery token records |
| `auth_limits` | Authentication and recovery rate-limit records |
| `email_outbox` | Queued transactional emails |
| `menu` | Menu items, prices, options and image references |
| `menu_images` | Persistently stored uploaded food photographs |
| `settings` | Restaurant details and configuration |
| `orders` | Customer orders and payment/fulfilment information |
| `payment_intents` | Pending and processed Paystack payment references |
| `favourites` | Customer favourite order relationships |

### Food image uploads

The administration dashboard accepts local JPG, PNG and WebP files up to approximately 25 MiB. A browser preview displays the chosen image before saving; oversized images are optimised for menu delivery, with the backend enforcing a stored-image limit of 5 MiB.

On save, the API validates the uploaded image's format, stores its bytes in `menu_images`, and associates the food item with a stable image reference. PostgreSQL uses `BYTEA` and SQLite uses `BLOB` for the binary image data. Customer and admin interfaces retrieve the image from the API.

Images therefore survive server restarts and redeployments when the same persistent database is used. Existing bundled food photographs continue to work.

After uploading an image, verify its storage in Neon's SQL Editor:

```sql
SELECT id, mime, octet_length(bytes) AS size_bytes
FROM menu_images;
```

An empty result means no uploaded images are stored yet. If the table does not exist, confirm that the updated API has started successfully and that the selected Neon branch/database matches the connection string.

### Moving an existing SQLite database to PostgreSQL

The repository includes an optional migration script, `server/migrate-sqlite.mjs`. It can copy supported local data, including uploaded images, into an **empty** PostgreSQL database.

Back up the SQLite database directory, stop services that use the source and destination, and follow the instructions in [docs/HOSTING.md](docs/HOSTING.md). Resolve pending payments before migration. The migration refuses an occupied target; permanent Google identity links are preserved for migrated customers. Login sessions and in-flight Google OAuth flows are not transferred.

## Expo development

The customer app can be developed without rebuilding the production web export after every source edit.

### Start the API first

Open a terminal at the project root:

```powershell
npm start
```

### Configure the customer Expo API URL

Open a second terminal at the project root:

```powershell
cd client
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Choose the API URL appropriate for the device:

| Environment | Example value for `EXPO_PUBLIC_API_URL` |
| --- | --- |
| Web development on the same computer | `http://localhost:3000` |
| Android emulator running on your computer | `http://10.0.2.2:3000` |
| iOS simulator on a Mac | `http://localhost:3000` |
| Physical phone using the local API | `http://YOUR_COMPUTER_LAN_IP:3000` |
| Physical phone using deployed API | `https://YOUR-SERVICE.onrender.com` |

On the Windows computer, use `ipconfig` to find the active network adapter's IPv4 address. For a physical device on the local network, ensure that both devices can reach each other and that the computer permits the API port through its firewall. A phone's `localhost` refers to the phone itself, not the laptop.

### Start the customer app

From inside `client/`:

```powershell
npx expo start
```

Alternatively, from the project root:

```powershell
npm run dev:client
```

Choose the appropriate Expo CLI option:

- Press **w** to open the web development version.
- Press **a** to open a configured Android emulator.
- Press **i** to open an iOS simulator on macOS.
- Scan the QR code with a compatible Expo Go application if the installed version supports this project's SDK. Otherwise, create and install an Expo development build.

The customer project targets Expo SDK 54. Ensure the device runtime is compatible; the latest Expo Go version may not support an older SDK. Follow [Expo's development build guide](https://docs.expo.dev/develop/development-builds/introduction/) if needed.

Expo's development server supports fast refresh for frontend changes. To test Google sign-in on a separate Expo web origin, configure `GOOGLE_OAUTH_WEB_ORIGIN` as described above. For native OAuth, use an installed development build or APK with a reachable HTTPS backend. To clear its cache when troubleshooting:

```powershell
npx expo start --clear
```

### Start the admin development server

In another terminal, return to the project root and run:

```powershell
npm run dev:admin
```

The administrator development website runs at [http://localhost:8082](http://localhost:8082). Its API is the Node.js server on port 3000. If a separate admin environment is used, set `EXPO_PUBLIC_API_URL=http://localhost:3000` in `admin/.env`.

The admin application is designed for browsers; only the customer application is packaged as the mobile APK.

## Building the Android APK

A web export and a mobile APK are different build artifacts. `npm run build` creates the two browser applications; it does not generate a native Android installer.

Use Expo Application Services (EAS) to create a signed customer APK that can be installed directly on Android devices.

### Step 1 — Prepare the backend

Deploy the Node.js service and verify that its public HTTPS API is reachable. A distributed app must use this public API address, not `localhost` or a private laptop IP.

### Step 2 — Log in to Expo and configure the customer project

From the repository root:

```powershell
cd client
npx eas-cli@latest login
npx eas-cli@latest build:configure
```

Sign in to your Expo account, select or create the intended Expo project, and follow the prompts for Android. EAS configuration belongs inside `client/`, where the customer Expo project is located. Keep the configuration and generated project ID associated with your own Expo account.

### Step 3 — Configure an APK build profile

Open `client/eas.json`, generated during configuration. Add an internal-distribution **preview** profile, or update the existing one. Merge it with existing profiles instead of overwriting them unnecessarily.

Example of a minimal configuration:

```json
{
  "build": {
    "preview": {
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      },
      "env": {
        "EXPO_PUBLIC_API_URL": "https://YOUR-SERVICE.onrender.com"
      }
    },
    "production": {}
  }
}
```

Replace the example URL with the actual production API origin before building. Setting the public address in the EAS build profile allows the cloud build to receive it even when local environment files are excluded from Git.

The preview build is intended for direct installation and device testing. The default Android store build normally produces an AAB rather than an APK.

### Step 4 — Generate the signed APK

Still inside `client/`:

```powershell
npx eas-cli@latest build --platform android --profile preview
```

Follow EAS's Android signing prompts. For a first build, you may allow EAS to create and manage the Android signing keystore; if updating an already distributed app, retain the existing signing identity. Never publish the keystore or private signing credentials in GitHub or Google Drive.

Wait for the cloud build to complete, then download the APK from the build results page. Test installation, menu browsing, email/password accounts, Google sign-in and its **Open Feasts at K** return, cart, checkout, image loading and order history on an actual Android device before distributing it.

### Step 5 — Make the APK downloadable from the website

1. Name the signed file `feasts-at-k.apk`.
2. Place it in the repository root's `downloads/` folder:

   ```text
   downloads/feasts-at-k.apk
   ```

3. Commit the public release file, subject to GitHub's file-size limits, and redeploy the service so the file is included.

The website's **Download Android APK** action points to:

```text
https://YOUR-SERVICE.onrender.com/downloads/feasts-at-k.apk
```

For local testing, the same file is served at `http://localhost:3000/downloads/feasts-at-k.apk`. The server returns 404 if a release APK has not been provided. Very large binaries may require a release hosting service and a corresponding change to the download URL.

The APK is for Android only. iOS installation and distribution follow Apple's separate signing and provisioning requirements. A signed APK is not required to run the web applications.

**Official Expo references:**

- [Create your first Expo build](https://docs.expo.dev/build/setup/)
- [Build APKs for Android devices](https://docs.expo.dev/build-reference/apk/)
- [Configure EAS build profiles](https://docs.expo.dev/build/eas-json/)
- [Environment variables in Expo](https://docs.expo.dev/guides/environment-variables/)
- [EAS builds in repositories containing multiple projects](https://docs.expo.dev/build-reference/build-with-monorepos/)

## Payments and transactional emails

### Paystack card payments

Paystack provides the hosted card payment form. The restaurant does not collect raw card details through its own API.

For development:

1. Sign in to the [Paystack dashboard](https://dashboard.paystack.com/) and select the appropriate business.
2. Obtain its **test** secret key from API Keys & Webhooks.
3. Set the following in the private backend environment:

   ```dotenv
   PAYSTACK_MODE=test
   PAYSTACK_SECRET_KEY=sk_test_REPLACE_WITH_YOUR_OWN_KEY
   APP_PUBLIC_URL=http://localhost:3000
   ENABLE_LEGACY_TEST_CARDS=false
   ENABLE_TEST_PAYMENTS=true
   ```

4. Restart the backend. Card checkout becomes available when the gateway is configured.
5. Follow the [Paystack test payment guide](https://paystack.com/docs/payments/test-payments/) to test approved and declined transactions.

The backend initialises a transaction with a server-calculated amount and verifies the reference, amount, currency, gateway mode and customer email before accepting successful card payments. Cart and pending-payment recovery behaviour protect customers from treating an unverified redirect as a completed purchase.

For a public deployment, use your actual HTTPS origin and configure the webhook URL:

```text
https://YOUR-SERVICE.onrender.com/api/paystack/webhook
```

The backend validates supported webhook signatures and verifies successful transactions with the gateway. A localhost endpoint is not publicly reachable by Paystack; use a suitable public test deployment to verify webhook delivery.

Do not enter real card details in the test environment or replace a test key with a live key until payment handling is ready for real customers.

### Cash on delivery and revenue

Cash on delivery is available independently of Paystack. Staff must confirm cash payment after delivery and collection.

The admin revenue metric totals the value of delivered orders, including delivery fees, across supported payment methods. It is a fulfilment-based gross order value, **not** a net bank settlement, profit figure or record of collected cash alone. Payment statuses are tracked separately. Cancelled and undelivered orders do not contribute to delivered revenue.

Refunds and chargebacks are not automated; reconcile them in the payment provider dashboard.

### Resend transactional emails

[Resend](https://resend.com/) is used for order confirmation and password reset messages.

1. Create or select a Resend account.
2. Verify a sending domain you control.
3. Generate a private API key.
4. Set `RESEND_API_KEY` and `EMAIL_FROM` in the private backend environment.
5. Configure `APP_PUBLIC_URL` so reset links open the correct deployed website.
6. Restart the backend and verify delivery using an email address you control.

The password recovery process uses hashed, single-use reset tokens that expire after 30 minutes. Resetting the password revokes existing sessions. When email is unavailable locally, order messages may remain queued and the password recovery flow reports that email is unavailable. Production hosting is configured to require email settings.

## API overview

The Node.js API uses JSON requests and responses for application data. Uploaded images are returned as binary image responses. Protected routes require an authenticated session bearer token; administrative operations additionally require the administrator role.

| Method and route | Purpose | Access |
| --- | --- | --- |
| `GET /api/health` | API and database health check | Public |
| `GET /api/catalog` | Available meals, restaurant settings, checkout configuration and Google-auth availability | Public |
| `GET /api/menu-images/:id` | Retrieve an uploaded food photograph | Public |
| `POST /api/register` | Register a customer | Public |
| `POST /api/login` | Authenticate a user with email/password | Public |
| `POST /api/auth/google/start` | Start the Google authentication flow and receive the authorization URL | Public; when configured |
| `GET /api/auth/google/callback` | Receive Google's callback and exchange the code | Valid OAuth state |
| `POST /api/auth/google/complete` | Redeem both handoff proofs, complete profile or account linking, and issue a customer session | Valid, unexpired OAuth flow |
| `POST /api/forgot-password` | Request a password reset | Public |
| `POST /api/reset-password` | Complete a password reset | Valid reset token |
| `POST /api/logout` | End a session | Authenticated |
| `GET /api/profile`, `PUT /api/profile` | Read and update profile information | Authenticated |
| `GET /api/orders`, `POST /api/orders` | Read own orders or place an eligible order | Authenticated / customer |
| `GET /api/favourites` | Read favourite orders | Customer |
| `POST /api/paystack/initialize` | Initialise hosted checkout | Authenticated customer |
| `POST /api/paystack/verify` | Check a payment transaction | Authenticated customer |
| `POST /api/paystack/webhook` | Receive supported payment events | Verified gateway signature |
| `GET /api/admin/menu`, `POST /api/admin/menu` | Read menu and create food items | Administrator |
| `PUT /api/admin/menu/:id`, `DELETE /api/admin/menu/:id` | Edit or delete a menu item | Administrator |
| `GET /api/admin/orders` | Retrieve administrative order history | Administrator |
| `PUT /api/admin/orders/:id` | Update order fulfilment | Administrator |
| `PUT /api/admin/orders/:id/payment` | Confirm eligible cash payment | Administrator |
| `PUT /api/admin/restaurant` | Update restaurant settings | Administrator |

See `server/index.mjs` for the authoritative request validation rules, route definitions and access controls.

## Testing and verification

Run the following commands from the repository root after installing dependencies:

```powershell
npm test
npm run typecheck
npm run build
```

| Command | Purpose |
| --- | --- |
| `npm test` | Run automated backend and analytics regression tests |
| `npm run typecheck` | Check TypeScript types in both applications |
| `npm run build` | Generate both production web exports |

The test suite covers email/password authentication, Google OAuth signup, returning login, secure account linking, invalid-token rejection, native handoff and replay protection, order lifecycle, email recovery and delivery, favourites, payments using mocked gateway responses, revenue calculations, database migration, APK downloads, image upload validation and image persistence across a local database restart.

PostgreSQL-specific integration tests can be run by configuring `TEST_DATABASE_URL`, `TEST_IMAGE_DATABASE_URL` and `TEST_GOOGLE_DATABASE_URL` as private environment variables pointing to separate, empty disposable test databases. Never use the production restaurant database for automated tests. Unconfigured PostgreSQL-specific tests are skipped.

To run just the Google integration suite:

```powershell
node --test server/google-oauth.test.mjs
```

The Google API tests use a local mock provider with signed identity tokens; they do not require real Google credentials or contact the Google service. The optional PostgreSQL Google integration test runs only when `TEST_GOOGLE_DATABASE_URL` is configured.

For optional browser verification, after building the client, start the isolated fixture in one terminal and run the smoke test in another (requires Python, Playwright and a functioning Chromium installation):

```powershell
node tests/google-oauth-browser-fixture.mjs
# In another terminal:
python tests/google_oauth_smoke.py
```

The fixture uses in-memory SQLite, fake provider credentials and loopback port 3091 by default. Do not run or deploy it as the restaurant server.

**Verification scope:** the development snapshot passed both web builds, both TypeScript checks and 17 local automated tests; three PostgreSQL integration tests were skipped without dedicated test database URLs. The browser smoke test, actual Google provider authentication and installed-device handoff must be verified in the target environment before a production release.

### Manual acceptance checklist

- [ ] Customer registration, login, profile editing and logout work.
- [ ] Google sign-in is available only after the two server credentials are configured.
- [ ] New Google users complete delivery/contact details; returning users reuse the same customer account and order history.
- [ ] Existing password accounts require password confirmation before linking Google; staff accounts cannot use customer Google authentication.
- [ ] Google cancellation, invalid or expired flows and checkout return are handled correctly.
- [ ] Google authentication works on the deployed website and installed Android application.
- [ ] Both the customer and admin web applications load at mobile, tablet and desktop sizes.
- [ ] Menu search and category filters display accurate results.
- [ ] Cart additions, meal options, quantities and removals work.
- [ ] Cash-on-delivery checkout creates an order.
- [ ] Paystack test payment approval, decline and recovery work end to end.
- [ ] Order confirmation and password reset emails reach a controlled inbox.
- [ ] Staff can add a meal with an uploaded photo and update its price or availability.
- [ ] The customer catalogue shows admin changes after refreshing.
- [ ] Uploaded images, accounts, favourites and orders remain after restarting the backend.
- [ ] Staff can update order status and confirm eligible cash payments.
- [ ] Delivered-order revenue reflects the intended order records.
- [ ] The production PostgreSQL connection and backup process have been verified.
- [ ] An actual Android device can install the signed APK and reach the deployed API.

Additional documentation:

- [Design specification](docs/design.html)
- [Verification checklist](docs/TESTING.md)
- [Android download instructions](downloads/README.md)
- [Geist font licence](docs/GEIST-LICENSE.txt)

## Deployment

### Deployment architecture

- **Render:** Builds both Expo web applications using the included Dockerfile and runs the Node.js API in a single Docker web service.
- **Neon:** Hosts the PostgreSQL database so server restarts and redeployments do not remove customer data or uploaded food images.
- **Google OAuth / OpenID Connect:** Provides customer sign-in and account creation using verified Google identities.
- **Paystack:** Handles hosted card checkout and payment events.
- **Resend:** Sends transactional emails.

### Deploy using Render and Neon

1. Commit the application source and lockfiles to GitHub. Keep private environment files and databases out of source control.
2. Create or select a Neon project and copy the intended secure PostgreSQL connection string.
3. Configure the verified Resend sender and private API key.
4. Open [Render](https://dashboard.render.com/), connect the GitHub repository and create a Blueprint from `render.yaml`.
5. Supply required backend environment variables in Render's private environment settings, including `DATABASE_URL`, the initial admin credentials, `RESEND_API_KEY` and `EMAIL_FROM`.
6. Enable `REQUIRE_DATABASE_URL=true` and `REQUIRE_EMAIL=true`; the included Blueprint configures these flags. Set `ENABLE_LEGACY_TEST_CARDS=false` and `ENABLE_TEST_PAYMENTS=false` for live operations.
7. Set `APP_PUBLIC_URL` to the actual public HTTPS origin. Add Paystack settings and register its webhook if card payments are required. To enable Google authentication, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` privately, register the public `/api/auth/google/callback` URL in Google Cloud, and remove any localhost frontend-return override.
8. Deploy the service and confirm that `/api/health` returns a successful response.
9. Open the public website and the administrator dashboard, and perform the manual acceptance checks.
10. Build and test the native Android APK using the deployed HTTPS API URL, if mobile distribution is required.

After deployment, the application is served at the following routes on the actual service hostname:

| Application | Route |
| --- | --- |
| Customer website | `/` |
| Admin dashboard | `/admin` |
| API health | `/api/health` |
| Customer sign in / sign up | `/login`, `/register` |
| Google callback | `/api/auth/google/callback` |
| Android download | `/downloads/feasts-at-k.apk` |

For detailed setup, database migration and hosting instructions, see the [Render + Neon deployment guide](docs/HOSTING.md). Review provider pricing and limits before enabling paid services. Free-tier web services may experience cold starts.

## Troubleshooting

| Issue | What to check |
| --- | --- |
| `npm error Missing script: build` | Confirm you are in the repository root and that its `package.json` belongs to Feasts at K, not an unused Expo starter. Run `npm run` to list scripts. |
| `Build the web app with npm run build` | A web export is missing. Run `npm run build` and start the API after both exports succeed. |
| Metro cannot resolve an image | Check that the filename, extension, case and relative path match the actual asset in the correct client or admin folder. |
| Source edits do not appear at port 3000 | That address serves exported web files. Rebuild, or use the Expo development server for fast refresh. |
| Neon reports that `menu_images`, `google_identities` or `google_oauth_flows` does not exist | Confirm the updated `server/database.mjs` is present, restart the API and check that Neon is displaying the database/branch in use. |
| `getaddrinfo ENOTFOUND` | Replace any placeholder host in `DATABASE_URL` with the real Neon connection string. |
| Physical device cannot reach the API | Use the computer's reachable LAN IP for local testing or the deployed HTTPS origin. Verify network and firewall access. |
| Admin menu changed but customer view is unchanged | Refresh the customer catalogue and confirm both applications use the same backend/database. |
| Card payment is not available | Verify the Paystack key, mode and backend configuration; restart the backend. |
| Password reset email does not arrive | Check the Resend key, verified sender, public origin and email delivery logs. |
| Google button is missing | Confirm both Google environment values are set in the root `.env`, restart the API, refresh the catalogue and ensure the latest client web export is served. |
| Google returns `redirect_uri_mismatch` | Register the exact API callback formed from `APP_PUBLIC_URL` plus `/api/auth/google/callback`. Check origin, port, scheme and path. |
| Google consent or access is denied | Verify OAuth audience, test-user permissions, app publishing status and applicable consent-screen requirements. |
| Google sign-in returns to the wrong web origin | Check `GOOGLE_OAUTH_WEB_ORIGIN`; omit it for same-origin production hosting. |
| Android Google sign-in cannot reopen the app | Install the updated APK/development build with the configured `feastsatk` scheme and reachable HTTPS API. Tap **Open Feasts at K** in the browser. |
| Windows tests fail with `EPERM` while removing a temporary SQLite folder | Verify the server shutdown implementation awaits the email worker and closes database handles before resolving the close callback. Stop old processes and rerun `npm test`. Do not delete or reset the production database. |
| PostgreSQL SSL mode warning with successful startup | Review the secure TLS settings supplied by Neon; explicitly use `sslmode=verify-full` when appropriate. A warning alone does not mean the database failed to connect. |
| APK download returns 404 | Publish a signed Android release at the exact required path and redeploy. |

## Security and maintenance

- Keep database URLs, API secrets (including Google OAuth client secrets), administrator credentials and signing keys private. Do not commit them to Git; store credential files outside the source tree.
- Avoid exposing private data in screenshots, Figma files, Google Drive submissions, error reports or repository documentation.
- Maintain secure HTTPS for public access, Google OAuth and payment callbacks. Authorise only the actual required callback origins in provider settings.
- Use a separate test database and sandbox payment configuration for development.
- Back up your database and verify recovery before major upgrades. Preserve private `.env`, `.git` and `data/` when updating an existing installation.
- The backend validates user permissions and calculates prices server-side. Passwords are stored as salted hashes and session/reset tokens are protected.
- Review privacy, terms, customer data retention, payment reconciliation and restaurant operational processes before accepting live orders.
- Review dependency advisories and verify compatibility before upgrading the Expo SDK or other dependencies.
- If credentials were accidentally committed, rotate them; adding the file to `.gitignore` does not remove previously committed secrets.

### Updating the repository

After making and verifying changes, review your Git status and commit the relevant files:

```powershell
git status
git add .
git commit -m "docs(readme): document Google OAuth authentication, account linking, database persistence and deployment"
git push
```

Before submitting the project, replace all URL placeholders in **Project links and design resources** and verify that reviewers can open the intended resources without access to private credentials.

See [LICENSE](LICENSE) for the repository's licence text and applicable asset/font licences.

---

Developed by **Khaviso Vutshila Vukeya**.
