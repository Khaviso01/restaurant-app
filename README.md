# Feasts at K

**A full-stack restaurant ordering application and administration dashboard.**

Feasts at K allows customers to discover meals, customise their orders, check out, track order fulfilment and reorder their favourites. A separate, role-protected administration dashboard enables restaurant staff to manage the menu, upload food photographs, update order statuses and monitor delivered-order revenue.

The project uses React Native and Expo for the customer application and React Native Web for the administration dashboard. Both applications communicate with a shared Node.js REST API, backed by PostgreSQL in production or SQLite for local development. Google OAuth/OpenID Connect complements email-and-password authentication for customers, Paystack handles hosted card checkout, and Resend delivers transactional emails.

## Application preview

<img src="./client/assets/feasts-at-k-preview.png" alt="Feasts at K mobile application preview" width="500">

## Table of contents

- [Application preview](#application-preview)
- [Project links and design resources](#project-links-and-design-resources)
- [Features](#features)
- [How the application works](#how-the-application-works)
- [Technology stack](#technology-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Database and image persistence](#database-and-image-persistence)
- [Expo development](#expo-development)
- [Building the Android APK](#building-the-android-apk)
- [Testing and verification](#testing-and-verification)
- [Deployment](#deployment)

## Project links and design resources

### Google Drive

| Resource | Link |
| --- | --- |
| Android APK | [Download Android application](https://drive.google.com/drive/u/0/folders/17yjF4PPLlApjzZhpS8lQSAkYc8sJUTyj) |

The admin dashboard requires authorised staff credentials. Configure the initial administrator through the private root `.env` file (or Render's environment settings), not this README. For assessment, provide authorised reviewers with temporary access privately, and revoke or rotate it afterwards.

### Figma designs

| Design deliverable | Link |
| --- | --- |
| Information architecture | [View information architecture](https://www.figma.com/design/vz7beH9aYOolab3X9uAL2B/Restaurant-App---Feasts-at-K?node-id=0-1&t=EL3Kr1jKxFqrsbxu-1) |
| User flow diagrams | [View user flows](https://www.figma.com/design/vz7beH9aYOolab3X9uAL2B/Restaurant-App---Feasts-at-K?node-id=0-1&t=EL3Kr1jKxFqrsbxu-1) |
| Moodboard and visual direction | [View moodboard](https://www.figma.com/design/vz7beH9aYOolab3X9uAL2B/Restaurant-App---Feasts-at-K?node-id=0-1&t=EL3Kr1jKxFqrsbxu-1) |
| Mobile wireframes | [View mobile wireframes](https://www.figma.com/design/vz7beH9aYOolab3X9uAL2B/Restaurant-App---Feasts-at-K?node-id=0-1&t=EL3Kr1jKxFqrsbxu-1) |
| Tablet wireframes | [View tablet wireframes](https://www.figma.com/design/vz7beH9aYOolab3X9uAL2B/Restaurant-App---Feasts-at-K?node-id=0-1&t=EL3Kr1jKxFqrsbxu-1) |
| Desktop wireframes | [View desktop wireframes](https://www.figma.com/design/vz7beH9aYOolab3X9uAL2B/Restaurant-App---Feasts-at-K?node-id=0-1&t=EL3Kr1jKxFqrsbxu-1) |
| Interactive prototype | [Open interactive Figma prototype](https://www.figma.com/design/vz7beH9aYOolab3X9uAL2B/Restaurant-App---Feasts-at-K?node-id=0-1&t=EL3Kr1jKxFqrsbxu-1) |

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
4. At checkout, the customer signs in or creates an account if necessary, using email and password or Google when configured. The Google flow returns the customer to checkout when checkout initiated authentication.
5. The customer confirms their delivery details and payment method.
6. The server validates the current menu prices, availability, quantities and customisation selections. It calculates the order total and delivery fee in integer cents rather than trusting a total supplied by the frontend.
7. For card payments, the customer completes payment on Paystack's hosted page. The backend verifies the transaction before creating the paid order. For cash on delivery, the backend creates an order without collecting an online payment.
8. The customer receives an order confirmation screen and, when configured, a confirmation email.
9. The customer can revisit their order history, review the current order status, save an order as a favourite or start a new order using an earlier one.

The same application session and profile model are used for both authentication methods. Traditional email and password login and password recovery remain available. On an installed native app, the external browser shows **Open Feasts at K** to return to the application and finish signing in.

### Administrator workflow

1. An administrator signs in at the separate admin dashboard.
2. Within **Food menu**, staff can add or edit a food item, upload its photograph, set prices and configure meal options.
3. Saving a food item updates the shared database. The customer application retrieves the updated catalogue the next time it fetches menu data.
4. Staff review incoming orders and update their fulfilment status.
5. When food has been delivered, staff mark the order as delivered. For cash on delivery, staff confirm payment only after receiving the cash.
6. The analytics dashboard calculates one revenue total based on delivered orders, including delivery fees.

The supported order statuses are:

```text
Pending > Preparing > Out for delivery > Delivered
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
│   ├── google-oauth.mjs       # Google authorisation code exchange and token verification
│   ├── menu-images.mjs        # Image validation and storage helpers
│   ├── migrate-sqlite.mjs     # Optional SQLite-to-PostgreSQL migration
│   ├── paystack.mjs           # Paystack integration
│   ├── payment-service.mjs    # Payment initialisation and verification
│   ├── email.mjs              # Transactional email delivery
│   └── *.test.mjs             # Backend automated tests
├── downloads/                 # Android installation file
│   └── feasts-at-k.apk        # Signed Android APK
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

### Step 1: Clone the repository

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

### Step 2: Configure the backend

From the root of the repository, create a local environment file if one does not already exist:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Enter a private administrator email address and strong, unique password.

The initial administrator is created during database initialisation. Changing the environment password after an account already exists does not reset that existing account. Use the supported password recovery flow or an authorised account-maintenance procedure to change an existing password.

### Step 3: Install dependencies

From the project root, run:

```powershell
npm run setup
```

### Step 4: Build the web applications

```powershell
npm run build
```

### Step 5: Start the backend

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

Customers can register through the website with email and password or choose Google after configuring OAuth.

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
| `GOOGLE_CLIENT_SECRET` | Private Google OAuth client secret; the API uses it for the authorisation code exchange. Never expose it to either frontend. |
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

## Database and image persistence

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

For native OAuth, use an installed development build or APK with a reachable HTTPS backend. To clear the Expo development server's cache when troubleshooting:

```powershell
npx expo start --clear
```

### Start the admin development server

In another terminal, return to the project root and run:

```powershell
npm run dev:admin
```

The admin application is designed for browsers; only the customer application is packaged as the mobile APK.

## Building the Android APK

A web export and a mobile APK are different build artifacts. `npm run build` creates the two browser applications.

Use Expo Application Services (EAS) to create a signed customer APK that can be installed directly on Android devices.

### Step 1: Prepare the backend

Deploy the Node.js service and verify that its public HTTPS API is reachable. A distributed app must use this public API address, not `localhost` or a private laptop IP.

### Step 2: Log in to Expo and configure the customer project

From the repository root:

```powershell
cd client
npx eas-cli@latest login
npx eas-cli@latest build:configure
```

Sign in to your Expo account, select or create the intended Expo project, and follow the prompts for Android. EAS configuration belongs inside `client/`.

### Step 3: Configure an APK build profile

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

Replace the example URL with the actual production API origin before building.

### Step 4: Generate the signed APK

Still inside `client/`:

```powershell
npx eas-cli@latest build --platform android --profile preview
```

Wait for the cloud build to complete, then download the APK from the build results page.

The APK is for Android only. The release file is stored at `downloads/feasts-at-k.apk`. With the backend running locally, it is available at [http://localhost:3000/downloads/feasts-at-k.apk](http://localhost:3000/downloads/feasts-at-k.apk).

**Official Expo references:**

- [Create your first Expo build](https://docs.expo.dev/build/setup/)
- [Build APKs for Android devices](https://docs.expo.dev/build-reference/apk/)
- [Configure EAS build profiles](https://docs.expo.dev/build/eas-json/)
- [Environment variables in Expo](https://docs.expo.dev/guides/environment-variables/)
- [EAS builds in repositories containing multiple projects](https://docs.expo.dev/build-reference/build-with-monorepos/)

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

## Deployment

### Deployment architecture

- **Render:** Builds both Expo web applications using the included Dockerfile and runs the Node.js API in a single Docker web service.
- **Neon:** Hosts the PostgreSQL database so server restarts and redeployments do not remove customer data or uploaded food images.
- **Google OAuth / OpenID Connect:** Provides customer sign-in and account creation using verified Google identities.
- **Paystack:** Handles hosted card checkout and payment events.
- **Resend:** Sends transactional emails.

After deployment, the application is served at the following routes on the actual service hostname:

| Application | Route |
| --- | --- |
| Customer website | `/` |
| Admin dashboard | `/admin` |
| API health | `/api/health` |
| Customer sign in / sign up | `/login`, `/register` |
| Google callback | `/api/auth/google/callback` |
| Android download | `/downloads/feasts-at-k.apk` |

### Updating the repository

After making and verifying changes, review your Git status and commit only the relevant files.

See [LICENSE](LICENSE) for the repository's licence text and applicable asset/font licences.

---

Developed by **Khaviso Vutshila Vukeya**.