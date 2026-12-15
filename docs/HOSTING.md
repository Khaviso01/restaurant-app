# Hosting Feasts at K on Render + Neon

The customer and admin apps stay in the same repository. Render builds both Expo
web apps and runs the Node.js API. Neon hosts the shared PostgreSQL database;
registrations, profiles, favourites, orders, menu items and restaurant settings
survive restarts, redeployments and device changes.

Feasts at K accepts cash-on-delivery and Paystack card payments when configured. The legacy simulated card picker is disabled. Revenue is based on delivered orders. Payment records retain their original payment status and mode. The free Render
web service may take about a minute to wake after 15 minutes of inactivity.
Neon and Render free tiers have usage limits. Check the current plans before
creating resources, and do not upgrade to a paid plan unless you intend to.

## 1. Put the project on GitHub

Extract the ZIP. Keep the **existing** local `data/` directory backed up if you
previously registered users or made orders. Copy the updated source into your existing repository without deleting its
`.git`, `.env` or `data/` directory. The shipping ZIP contains source and locked
dependencies only; Render builds the web exports. Generated directories are
ignored by Git and Docker.

The repository root must contain `render.yaml`, `Dockerfile`, `package.json`,
`package-lock.json`, `client/`, `admin/`, `server/` and `downloads/`.

If you already have a GitHub repository and remote configured:

```powershell
# If older releases tracked generated files, remove them from Git's index.
git rm -r --cached --ignore-unmatch client/dist admin/dist docs/screenshots node_modules client/node_modules admin/node_modules
git add .
git status
git commit -m "chore: prepare Feasts at K for deployment"
git push
```

For a new repository, create it at https://github.com/new (private is fine),
then run the commands GitHub shows to initialise and push your existing files.
Do not publish `.env`, database backups or payment credentials. If a secret was previously committed, rotate it; ignoring the file does not remove it from Git history.

## 2. Create a free Neon project

1. Open https://console.neon.tech/ and create a free project called `feasts-at-k`.
2. Choose a region near your planned Render service.
3. From the project dashboard choose **Connect**. Select the database and role
   you want to use, and enable connection pooling.
4. Copy the PostgreSQL connection string, including its TLS settings
   (typically `sslmode=require`). Keep it private.

No manual SQL setup is required. Feasts at K creates its own tables and initial
menu when the server first starts.

### Optional: move your existing local data to Neon

Skip this section if you only need a fresh database. Before starting Render,
stop the local Feasts at K server and make a backup of the entire `data/`
directory (including any SQLite WAL/SHM files). Use an empty Neon database.
Copy `.env.example` to `.env`, replace the example connection string and
admin credentials privately, and execute from the repository root:

```powershell
npm ci
node --env-file=.env server/migrate-sqlite.mjs "data/feasts.sqlite"
```

The migration keeps user IDs, password hashes, profile details, menu data,
restaurant settings, customer orders and favourites. It does not copy demo
accounts, orders belonging to those demo accounts, or login sessions.
Resolve pending Paystack payments before migration; completed payment records are copied. Customers must sign in again. It refuses to import into an occupied target
database, and does not modify your SQLite source. Do not run the import at
the same time as a web service using the target database.

Delete the private `.env` file if no longer needed, or retain it outside any
shared archive. `npm start` still uses SQLite unless database environment
variables are explicitly supplied to Node.

## 3. Deploy to Render

1. Open https://dashboard.render.com/ and choose **New > Blueprint**.
2. Connect your GitHub account and select the repository from step 1.
3. Render reads `render.yaml` and creates one free Docker web service. Set
   the five requested secret environment variables in Render's dashboard:

| Variable | Value |
| --- | --- |
| DATABASE_URL | The private Neon pooled connection string |
| ADMIN_EMAIL | Your own admin email address |
| ADMIN_PASSWORD | Your own strong, unique admin password (8–128 characters) |
| RESEND_API_KEY | Private API key from Resend |
| EMAIL_FROM | Verified sender address or display name with address |

The Blueprint sets `REQUIRE_DATABASE_URL=true` and `REQUIRE_EMAIL=true`.
Before deployment, register with [Resend](https://resend.com), verify a domain
you control, and configure the API key and sender. The service uses Render's
public HTTPS URL for reset links. If you use a custom domain, set
`APP_PUBLIC_URL=https://your-domain` explicitly. The public demo accounts are
retired, and old simulated orders are excluded from operational reporting.
Keep these variables on the backend only; never put them in Expo's
`EXPO_PUBLIC_*` environment variables. The initial admin is created once;
changing the password variable later does not reset an existing account.

For Paystack, add `PAYSTACK_SECRET_KEY` (start with a test key),
`PAYSTACK_MODE=test` and `APP_PUBLIC_URL` (the public HTTPS origin).
Set the webhook URL in your Paystack dashboard to
`https://YOUR-SERVICE.onrender.com/api/paystack/webhook`. If provided,
set `PAYSTACK_WEBHOOK_SECRET` to the signing secret. Never expose these keys.
Follow the payment instructions in the README before activating live mode.

4. Deploy and watch the build logs. Render uses the included Dockerfile to
   install locked dependencies, build both apps and launch the server.
5. Wait for the health check at `/api/health` to succeed.

If you create a Web Service manually instead of using a Blueprint, select
Docker, the free plan, use the repository root, set all seven variables above (including both REQUIRE flags)
and set Health Check Path to `/api/health`.

## 4. Open and verify the deployed app

Replace `YOUR-SERVICE` with the actual hostname Render displays after deployment:

- Customer: `https://YOUR-SERVICE.onrender.com/`
- Admin: `https://YOUR-SERVICE.onrender.com/admin`
- Health: `https://YOUR-SERVICE.onrender.com/api/health`

Register a customer with an email you control. Request a password reset, open
the received link, set a new password and sign in. Place a cash-on-delivery
order and verify the confirmation email arrives.
Place an order, log in as the admin, change the order status, then verify the
customer sees the new status. Only record cash payment after actual collection. Save the order as a favourite. Sign out, sign
in again, and check that the favourite and profile are still there. Redeploy
the app and check the same data again. The admin uses the credentials supplied
in Render; the public demo logins are disabled.

For a physical Android build, set `EXPO_PUBLIC_API_URL` to the deployed HTTPS
origin before building the APK, and put the resulting file at
`downloads/feasts-at-k.apk` in the repository. Re-deploy to publish it.
The browser app already uses the same origin; no public API URL is required.

## Troubleshooting

- First load slow: wait for the free service to wake.
- Startup error: verify the private Neon URL, SSL settings and admin variables
  and verified email settings under Render's Environment page. Never paste your connection string into an issue.
- Data missing: check that the deployed service uses the intended Neon database.
  The deployment deliberately refuses to fall back to a temporary SQLite file.
- If deploying an updated ZIP, ensure both app directories and the root lockfile
  are committed. A ZIP submitted as a single file is not the source repository.
- The native APK needs its own rebuild when the backend URL changes.

## Documentation

- [Render free services](https://render.com/docs/free)
- [Render Blueprints](https://render.com/docs/infrastructure-as-code)
- [Render environment variables](https://render.com/docs/configure-environment-variables)
- [Resend sender verification](https://resend.com/docs/dashboard/domains/introduction)
- [Resend email API](https://resend.com/docs/api-reference/emails/send-email)
- [Neon connection instructions](https://neon.com/docs/connect/connect-from-any-app)
