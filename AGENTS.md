# Feasts at K project guidance

This repository contains two separate Expo SDK 54 applications and a Node.js REST API.

## Project layout

- `client/app/` contains the customer Expo Router routes.
- `client/src/` contains reusable customer screens, components, hooks, services, Redux state and theme styles.
- `admin/src/` contains the administrator app; `admin/index.js` is its entry point.
- `server/` contains the Node.js API, SQLite/PostgreSQL database access, Paystack integration and transactional email workflows.
- `docs/` contains the design and deployment documents; `tests/` contains automated verification.

## Development

Use Node.js 24 LTS (minimum 22.13). From the root run `npm run setup`, `npm run typecheck`, `npm test`, `npm run build` and `npm start`. The API serves the customer web application on port 3000 and the admin interface at /admin.

Use the Expo SDK 54 documentation when changing Expo or React Native APIs. Install native dependencies from the correct application folder using the SDK-compatible Expo install workflow. The root is not an Expo starter app.

Keep Geist typography, shared theme tokens, responsive breakpoints and reusable components consistent. Write concise // comments for intent, security boundaries and non-obvious behaviour; avoid line-by-line commentary. Follow the existing language syntax for other file formats.

Never commit .env files, real card details, private API keys, customer databases, build outputs or node_modules. Keep real payment entry within the hosted payment gateway. Use isolated fixtures for automated tests. Verify both applications before shipping.
