# Tallyno Admin

Back office of the Tallyno platform (split-bill groups and tontines for francophone Africa). It is an observation and support tool, not a place that edits money: Tallyno is non-custodial and its ledger is immutable, so there is no "edit expense" or "mark as paid on behalf of a user".

The design reasoning (screens, API contract, security rules, phasing) is in [docs/ADMIN_DESIGN.md](docs/ADMIN_DESIGN.md).

## What it does

- **Dashboard**: new users and groups, active users, tontine round health, tracked money (never held), SMS volume, Pass revenue, activation funnel.
- **Users and groups**: masked phone numbers everywhere, groups with their tontine cycles and rounds, device sign-out, account suspension.
- **Finance**: manual payment confirmation (including reopening a failed one with a reason), refunds of payments that bought nothing (Pass already active, or paid after the checkout expired), made by hand and recorded here, promo codes, referral, Mobile Money fee grid.
- **Operations**: an inbox of what waits for a decision, SMS and notification delivery logs, the audit journal, read-only platform settings.
- **Access**: admins and their roles (super admin, support, finance), with permissions decided by the API.

Sensitive data (a full phone number, expense lines, per-member cycle figures) is shown only after the admin gives a reason. The API writes that reason and the admin's identity to the audit log before it answers.

## Stack

Vue 3, TypeScript, Vite, shadcn-vue (reka-ui), Tailwind CSS 4, Pinia, vue-router (file based), TanStack Query, TanStack Form with Zod, ofetch, Firebase web SDK (phone sign-in only), Vitest.

## Getting started

Requirements: Node 22.15 or newer, pnpm 10 or newer, a running [tallyno-api](../tallyno-api).

```bash
pnpm install
cp .env.example .env   # then fill the values below
pnpm dev
```

| Command                       | What it does                                                          |
| ----------------------------- | --------------------------------------------------------------------- |
| `pnpm dev`                    | Dev server                                                            |
| `pnpm build`                  | Typecheck and production build (run it before any non-trivial change) |
| `pnpm lint` / `pnpm lint:fix` | ESLint                                                                |
| `pnpm test`                   | Unit tests (Vitest)                                                   |

### Environment

| Variable                                                                                                 | Meaning                                                                       |
| -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `VITE_SERVER_API_URL`                                                                                    | Base URL of tallyno-api                                                       |
| `VITE_SERVER_API_PREFIX`                                                                                 | API prefix, `/api/v1`                                                         |
| `VITE_SERVER_API_TIMEOUT`                                                                                | Request timeout in milliseconds                                               |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Firebase **web** app of the Tallyno project (public identifiers, not secrets) |

To sign in against a real API you also need, outside this repo:

- the admin origin listed in the API `CORS_ORIGINS` and in Firebase Authentication, Settings, Authorized domains;
- your phone number in the API `ADMIN_PHONES` (bootstrap super admin), or a role granted by an existing super admin;
- phone sign-in enabled in Firebase (or a Firebase test phone number for local work).

## How access works

1. The admin enters a phone number and receives an SMS code (Firebase, invisible reCAPTCHA).
2. The Firebase token is exchanged for an API session at `POST /admin/auth/verify-firebase`. A number that is not an admin is refused before any account is created.
3. `GET /admin/me` returns the role and the **list of permissions**. The API owns the role matrix: the front only checks permission keys (`src/constants/permissions.ts`).
4. Every route is private unless it is flagged `meta.public`. A page declares `meta.requires: <permission>` in its `<route>` block; the router guard, the menu and the action buttons all follow it. The API enforces the same rules and answers 403.
5. The bearer token lives in `sessionStorage` and expires with the admin session (12 hours by default). A 401 ends the session; a 403 on a feature only shows an error.

## Project layout

```
src/pages/            file based routes (dashboard, users, groups, payments, vouchers, ...)
src/services/         ofetch client, session handling, one api module per domain
src/stores/           auth store (token, role, permissions)
src/router/guard/     deny-by-default auth guard and permission guard
src/components/       shadcn-vue components and shared pieces (reason dialog, pagination)
src/constants/        permission keys and role labels
docs/                 design proposal
```

Conventions: lists keep their filters in the URL, money is shown from the integer smallest unit with its currency, French UI copy, English code and comments.

Fonts, shared with the other Tallyno projects and self-hosted (the CSP only allows font files from this origin): DM Sans for text, Space Grotesk for figures, DM Mono for identifiers and references. DM Sans has no tabular figures, so anything that must line up (amounts, counts in tables) uses Tailwind's `tabular-nums`, which `src/assets/index.css` maps to Space Grotesk. Do not rely on `tabular-nums` with DM Sans alone.

## Tests

Unit tests cover the API client, the session and permission guards, the route table (the exact list of public routes), the auth store, form validation and the formatting helpers. The Firebase flow and the API itself are not covered here.

## Deployment

Static build served from Vercel (`vercel.json` rewrites everything to `index.html` and sets security headers). The Content-Security-Policy is shipped in **report-only** mode: switch it to enforcing once a real sign-in shows no violation, and set the API origin in `connect-src`.

## Credits

Started from [shadcn-vue-admin](https://github.com/Whbbit1999/shadcn-vue-admin) (MIT, see [LICENSE](LICENSE)). The logo and favicons are the Tallyno brand files shared with the mobile app and the web projects.
