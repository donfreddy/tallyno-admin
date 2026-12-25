# Tallyno Admin: design and API proposal

Status on 2026-12-25: largely implemented; the code is the truth. Of the 35 routes proposed in section 5, 8 were not built (`GET /admin/entitlements`, `GET /admin/subscriptions`, `GET /admin/groups/:id/events`, `GET /admin/stats/account-deletions`, `GET /admin/users/:id/payments`, `GET /admin/users/:id/referral`, `GET /admin/vouchers/:id/redemptions`, `POST /admin/payments/:id/refund`); refunds go through `/admin/refunds`, and the API has about 30 admin routes that this proposal does not list (journal, recap, phones, admins, platform...). The proposal was written after reading `tallyno-api` (Prisma schema, controllers, PRICING.md, LAUNCH_BACKLOG.md), `tallyno-mobile` (features, V1_BACKLOG.md) and this template.

## 1. What the platform is, and what that implies for an admin

Tallyno is a **non-custodial** app for francophone Africa: split-bill groups and tontines (DIRECT_P2P and MAMBO treasurer mode). It never holds money. The ledger is **immutable** (event store, soft deletes, amendments instead of edits, tontine cycles frozen once COMPLETED).

Two consequences drive every design choice below:

1. The admin is an **observability and support tool**, not a back office that edits money. No "edit expense", no "mark participant as paid", no "reopen cycle". Those would break the trust model and the audit trail.
2. The data is **personal and financial** (phones, who owes whom). The admin must be read-mostly, audited, and privacy-aware by default.

### What the admin is actually for (today)

| Job                                                               | Why now                                                                                          |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Know if the product works (activation, retention, tontine health) | Beta, PMF validation, `FEATURE_PRICING=false`                                                    |
| Support a user (find by phone, see groups, sessions, plan)        | Phone is the account key, people lose phones/numbers                                             |
| Confirm manual payments, handle refunds                           | `PAYMENT_PROVIDER=manual`; duplicate Pass payments are "logged for a manual refund" (PRICING.md) |
| Manage vouchers                                                   | API already exists (`/admin/vouchers`)                                                           |
| Tag pilot groups as founders                                      | PRICING.md: "An admin can tag a pilot group by hand"                                             |
| Watch messaging cost and abuse                                    | SMS and WhatsApp cost per message, SMS pumping limits exist                                      |
| Maintain the MoMo fee grid                                        | `FeeGrid` is versioned, append only, nobody can edit it without SQL today                        |

### What the admin must NOT do

- Edit or delete expenses, amendments, settlements, rounds, contributions.
- Show a giant "total money" hero number (it suggests custody; show tracked volume, labelled as such).
- Expose `TontineGroup.seedSecret` (never), full contribution history of a member without a logged reason (see 6).

## 2. Problems found in the current setup (to fix before building)

These are facts from the code, not preferences.

1. **The API has almost no admin surface.** Only `POST/GET/PATCH/DELETE /admin/vouchers` and `POST /subscriptions/manual-confirm` use `AdminGuard`. Users, groups, payments, stats: nothing. Roughly 25 endpoints are needed (section 5).
2. **Admin login creates users.** `POST /auth/verify-firebase` creates the `User` on first sign-in. An admin screen using it would let any phone number create an account via the admin app. Needs a dedicated `POST /admin/auth/verify-firebase` that checks the phone against the admin list **before** creating anything.
3. **Admin list is an env var** (`ADMIN_PHONES`, comma separated). Fine for 1 or 2 admins, but there is no role, no revocation without redeploy, no audit. Acceptable for P0 if the audit log ships with it.
4. **`manual-confirm` needs a `providerRef`**, and there is no endpoint to list pending payments. An admin cannot use it from a UI today.
5. **CORS**: `CORS_ORIGINS` on staging contains only `https://tallyno.meragix.dev`. The admin origin must be added or every call fails in the browser.
6. **URL prefix mismatch**: this template's `.env` has `VITE_SERVER_API_PREFIX=/api`, the API uses `api/v1` (`app.setGlobalPrefix('api/v1')`). Swagger is served at `/docs`.
7. **Response shape**: success is `{ status: 'success', data, meta: { pagination } }`, keys are **snake_case** (interceptor converts). The template's `IResponse` (`code`, `message`, `success`, `extra`) does not match and must be replaced.
8. `archi.md` in the API repo is outdated (7 migrations, no tontine). Trust `prisma/schema.prisma`.

## 3. Information architecture

```
PILOTAGE
  Dashboard
  A traiter (inbox)                    <- action queue, badge count in the sidebar
UTILISATEURS
  Utilisateurs
GROUPES
  Groupes (filter: split | tontine)
FINANCE
  Paiements
  Pass et abonnements
  Codes promo (vouchers)
  Parrainage
COMMUNICATION
  SMS et notifications
CONFIGURATION
  Grille de frais Mobile Money
  Plateforme (read-only flags)
  Administrateurs                      <- P3
AUDIT
  Journal d'audit
```

Decisions:

- **No separate "Tontines" top-level entry.** A tontine is a `Group` of type TONTINE with cycles. Two lists of the same thing is duplication. Cycle detail is a tab inside the group.
- **"A traiter" is its own page** because it is the only screen that tells the admin what to _do_, instead of what _happened_.
- Template leftovers to remove: `tasks`, `help-center`, `marketing` layout, faker data in `users`, "recent sales" and "overview-chart" demo components.

## 4. Screen designs

Conventions: French UI copy (Tallyno tone: simple, never accusatory, no "défaillant"), money shown as `XAF` with thousands separators, dates relative with absolute on hover, every table has URL-synced filters (shareable links between admins).

### 4.1 Dashboard

A period selector (7j, 30j, 90j) and a country filter (CM, CI, SN, GA, GH, NG) apply to the whole page.

```
+--------------------------------------------------------------------------+
| Dashboard                              [7j] [30j] [90j]   [Tous pays v]  |
+--------------------------------------------------------------------------+
| Nouveaux       Utilisateurs     Groupes        Cycles de      A traiter   |
| utilisateurs   actifs (WAU)     actifs         tontine actifs             |
|  128  +12%      412  +4%         96  +8%        41  +2%        7  (lien)  |
+--------------------------------------------------------------------------+
| Activation (30j)                      | Inscriptions et groupes (courbe) |
|  Inscrits            128   100%       |  /\    /\_/\                     |
|  A cree un groupe     71    55%       |_/  \__/     \__                  |
|  Groupe >= 3 membres  44    34%       |  --- inscrits  --- groupes crees  |
|  1er tour ouvert      29    23%       +----------------------------------+
|  1er tour solde       18    14%       | Sante des tours (30j)            |
+---------------------------------------|  Soldes a temps      82%  ####   |
| Tontines : argent suivi (pas detenu)  |  Soldes avec impayes  13%  #     |
|  Volume des tours ouverts  18,4 M XAF |  En cours              5%        |
|  Dettes actives             1,2 M XAF |  Amendes dues         34         |
+---------------------------------------+----------------------------------+
| Revenus Pass (30j)  42 000 XAF   |  Messages (30j)                       |
|  Pass actifs 12 | Essais 31      |  SMS 1 204 (cout 18 400 XAF) echecs 3%|
+--------------------------------------------------------------------------+
```

What goes on the dashboard, and why:

| Block                           | Source (verified in schema)                               | Why                                                                                                                |
| ------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| New users, WAU                  | `User.createdAt`, `Session.lastUsedAt`                    | Growth and retention, with no new tracking                                                                         |
| Active groups                   | `Group.lastActivity`                                      | Real usage, not creations                                                                                          |
| Activation funnel               | User, Group, GroupMembership, TontineRound                | This is the PMF signal. Mirrors the referral "activation" idea already in the API                                  |
| Round health                    | `TontineRound.status` (SETTLED vs SETTLED_WITH_DEFAULT)   | The product promise is "tontines that end well"                                                                    |
| Tracked volume and active debts | `TontineRound.potAmount`, `TontineDebt`                   | Labelled "suivi, non détenu" to stay consistent with non-custody                                                   |
| Pass revenue, trials            | `TransactionPayment` SUCCEEDED, `Entitlement`, trial rule | Only meaningful once pricing is on; show it greyed with a "Pricing désactivé" banner while `FEATURE_PRICING=false` |
| SMS volume, cost, failure rate  | `SmsMessage` (segments, status)                           | Direct cash cost, and the SMS pumping early warning                                                                |
| A traiter counter               | inbox (4.2)                                               | The only actionable number                                                                                         |

What is deliberately **not** on it: all-time totals without a period, a "total money" number, per-user financial data, leaderboards of members (shaming risk, GDPR-like exposure), real-time maps, template demo charts.

### 4.2 A traiter (inbox)

```
+------------------------------------------------------------------+
| A traiter                                                   7    |
+------------------------------------------------------------------+
| Paiements manuels en attente (3)                       [Voir tout]|
|  +237 6xx xx xx 01  Pass cycle 2  3 500 XAF   il y a 2 h [Confirmer][Echec]
| Doublons a rembourser (1)                              [Voir tout]|
|  Pass cycle 1 paye deux fois, ref PU-8841     il y a 1 j  [Marquer rembourse]
| Abonnements en periode de grace (2)                               |
| SMS en echec sur 24 h (1 lot)                                     |
| Groupes dormants a relancer (0)                                   |
+------------------------------------------------------------------+
```

Each row opens the relevant detail in a side sheet so the admin never loses the list.

### 4.3 Users list

Table (TanStack, template `data-table` reused). Columns: name or alias, phone (masked in the table, unmasked on the detail page and logged), country, plan (FREE | PRO | PASS holder), groups count, joined at, last seen, status (active | deleted).

Filters: free text (a phone number is an exact match on the FULL number, with the country code; a suffix search would let an admin rebuild numbers digit by digit without the audited reveal, so it was dropped; phone searches are audited without the digits) or a name, country, plan, "never created a group", "never seen for 30d", deleted. Row click opens a **quick-peek sheet**, "Ouvrir" goes to the full page.

Deleted accounts are anonymised in the API (`deletedAt`), show them greyed with no personal data and no actions.

### 4.4 User detail

Full page (deep-linkable), header plus tabs.

```
+--------------------------------------------------------------------------+
| <- Utilisateurs   Jean D.    +237 6xx xx xx 01   CM   [FREE]  [PRO v]    |
| Inscrit le 12/09/2026  Derniere activite il y a 2 h   Parraine par: Awa  |
+--------------------------------------------------------------------------+
| Vue d'ensemble | Groupes (4) | Appareils (2) | Paiements | Parrainage | Journal
+--------------------------------------------------------------------------+
| Numeros                         | Abonnement                             |
|  +237 6xx..01 principal  MTN    |  Plan FREE, actif                      |
|  +237 6xx..77 paiement   Orange |  Tontines organisees: 1 / 2            |
|                                 |  Pass: cycle 2 de "Tontine famille"    |
+---------------------------------+----------------------------------------+
| Zone sensible                                                            |
|  [Deconnecter un appareil] [Voir l'historique financier (motif requis)]  |
+--------------------------------------------------------------------------+
```

Tabs:

- **Groupes**: group, type, role (ADMIN | MEMBER), tontine role (PRESIDENT | TREASURER | MEMBER), status (ACTIVE | BANNED | LEFT), joined at. Click goes to the group page.
- **Appareils**: `Session` rows (device name, created, last used) with a "Déconnecter" action (revokes the session). Useful for the "lost phone" support case.
- **Paiements**: that user's `TransactionPayment`, `Entitlement`, voucher redemptions.
- **Parrainage**: referrer, referees, activations, credits (remaining = amount minus RESERVED/CONSUMED uses).
- **Journal**: audit log entries about this user (who from the admin team looked at or changed what).

Only write actions in P0 to P2: revoke a session, and (P3) suspend. Everything else is read-only.

### 4.5 Groups list and detail

List columns: name, type badge (SPLIT_BILL | TONTINE), members, currency, created by, last activity, founder flag, archived, active cycle (tontines).
Filters: type, country/currency, founder, archived, dormant (no activity for N days), "has active debts".

Detail tabs:

```
Vue d'ensemble | Membres | Depenses (split) | Cycles (tontine) | Activite
```

- **Vue d'ensemble**: description, category, base currency, created by, founder toggle (the only write, confirm dialog, audited), invite tokens count, SMS sent for this group.
- **Membres**: user or ghost (ghosts shown as "Sans l'app" with their invited-by), role, tontine role and status.
- **Dépenses (split)**: count and status split (OPEN, LOCKED, CANCELLED), total tracked, amendments count. Individual expense rows only behind a reason prompt (section 6).
- **Cycles (tontine)**: one card per cycle, then cycle detail page.
- **Activité**: filtered `DomainEvent` stream (aggregate type, event type, time) for debugging. Payload hidden by default.

#### Cycle detail (tontine)

```
+--------------------------------------------------------------------------+
| Tontine famille  >  Cycle 2   [ACTIVE]  MAMBO  Tresorier: Awa K.         |
| 20 000 XAF / membre / tour  | Mensuel, 5 du mois | Tirage securise: oui   |
+--------------------------------------------------------------------------+
| Tours                                                                    |
|  #1 Jean   SOLDE            pot 200 000   echeance 05/10   12/12 payes   |
|  #2 Awa    SOLDE_AVEC_IMPAYES pot 180 000  echeance 05/11   10/12 payes   |
|  #3 Paul   OUVERT           pot 200 000   echeance 05/12   4/12  payes   |
|  #4 ...    EN ATTENTE                                                    |
+--------------------------------------------------------------------------+
| Dettes actives 2 (40 000 XAF) | Amendes dues 3 | Contrat signe 11/12     |
| Tirage: engagement SHA-256 visible, graine non revelee                    |
+--------------------------------------------------------------------------+
```

Counts and statuses only. Per-member amounts are one click away behind the reason prompt.

### 4.6 Payments

Tabs: **A confirmer** (PENDING, provider manual), **Tous**, **Doublons**.
Columns: date, user, kind (subscription renewal | TONTINE_PACT | COLLECT_PACT), duration, amount, voucher and referral credit applied, `provider_ref`, status (PENDING | SUCCEEDED | FAILED | EXPIRED).
Actions on a pending row: **Confirmer** and **Marquer échec** (they call the existing `manual-confirm` pipeline, so idempotence is already handled), with a confirmation dialog repeating the amount and phone.
Duplicate rows (second paid Pass for an already active scope): action **Marquer remboursé** with a free-text reference of the real MoMo refund. Tallyno does not move money, the admin records that it was done outside.

### 4.7 Vouchers

Ships first because the API exists. List with code, type (percentage | fixed | first_month_free), target (subscription | pact | total), uses vs max, expiry, active toggle. Create/edit form built with `@tanstack/vue-form` and the same Zod rules as `CreateVoucherDto`. A **live preview** panel ("Sur 3 500 XAF, remise de 875 XAF") calls `POST /admin/vouchers/preview`.

Known API problem: `preview` takes the amount in the query string but the user from the session, so it previews _for the admin_. Fine for the maths, misleading for `newUsersOnly` and per-user limits. Add an optional `user_id` in the body.

### 4.8 SMS and notifications

Two tabs. **SMS** (`SmsMessage`: to, purpose INVITE | NOTIFICATION, status, provider, segments, requested by, group) with a daily cost chart and a "top requesters" table to spot pumping. **Notifications** shows `NotificationDelivery` failures by channel (PUSH, SMS, WHATSAPP) with the error message.

### 4.9 Fee grid

Table of the active rows per country and operator with the bracket, fee type, value. "Nouvelle version" creates a **new** row with `effective_at` and closes the previous one (`expired_at`), never an update, matching the append-only rule in the schema. Show a before/after example on a 10 000 XAF share.

### 4.10 Audit log

Every admin write, and every "sensitive view", as a row: admin, action, target type and id, reason, IP, timestamp. Read-only, filterable. Written server side, never from the client.

## 5. API proposal

Conventions (match the existing API, do not invent a second style):

- Prefix `/api/v1/admin/...`, all behind `SessionGuard` then `AdminGuard`, decorated with `@AppResponse()`.
- Envelope `{ status, data, meta: { pagination: { current_page, page_size, total_items, total_pages, has_next, has_previous } } }`, snake_case keys.
- Query params for lists: `page`, `page_size`, `sort` (`created_at:desc`), `q`, plus typed filters. Dates ISO 8601 UTC.
- Money in the smallest unit as integers, with a `currency` field, as everywhere else.
- Read side = CQRS **queries** with dedicated handlers (the API already separates commands and queries). No controller calling Prisma with business logic.
- Never return `seed_secret`, token hashes, FCM tokens.

Legend: **exists** / **new**.

| Area      | Endpoint                                               | State  | Notes                                                                                                                  |
| --------- | ------------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------- |
| Auth      | `POST /admin/auth/verify-firebase`                     | new    | Same payload as `/auth/verify-firebase`, rejects non-admin phones **without** creating a user, device name "Admin web" |
| Auth      | `GET /admin/me`                                        | new    | Admin identity, role, permissions                                                                                      |
| Auth      | `DELETE /auth/session`                                 | exists | Logout                                                                                                                 |
| Dashboard | `GET /admin/stats/overview?from&to&country`            | new    | KPI block with previous-period delta                                                                                   |
| Dashboard | `GET /admin/stats/timeseries?metric&interval&from&to`  | new    | metrics: `signups`, `groups_created`, `rounds_opened`, `rounds_settled`, `sms_sent`, `revenue`                         |
| Dashboard | `GET /admin/stats/funnel?from&to`                      | new    | The 5 activation steps                                                                                                 |
| Dashboard | `GET /admin/stats/tontine-health?from&to`              | new    | Round status distribution, debts, fines                                                                                |
| Dashboard | `GET /admin/stats/account-deletions`                   | new    | Reason counts (table has no user id by design)                                                                         |
| Inbox     | `GET /admin/inbox`                                     | new    | Counts plus top N items per category                                                                                   |
| Users     | `GET /admin/users`                                     | new    | Filters: `q` (full phone number, exact, or name), `country`, `plan`, `deleted`, `last_seen_before`                     |
| Users     | `GET /admin/users/:id`                                 | new    | Profile, phones, subscription, counters                                                                                |
| Users     | `GET /admin/users/:id/groups`                          | new    | Memberships with roles                                                                                                 |
| Users     | `GET /admin/users/:id/sessions`                        | new    | Devices                                                                                                                |
| Users     | `DELETE /admin/users/:id/sessions/:device_id`          | new    | Reuses `closeSession`, audited                                                                                         |
| Users     | `GET /admin/users/:id/payments`                        | new    | Payments, entitlements, redemptions                                                                                    |
| Users     | `GET /admin/users/:id/referral`                        | new    | Referrer, referees, credits                                                                                            |
| Groups    | `GET /admin/groups`                                    | new    | Filters: `type`, `is_founder`, `is_archived`, `dormant_days`, `has_active_debt`                                        |
| Groups    | `GET /admin/groups/:id`                                | new    | Overview                                                                                                               |
| Groups    | `PATCH /admin/groups/:id`                              | new    | Body limited to `{ is_founder }`, audited                                                                              |
| Groups    | `GET /admin/groups/:id/members`                        | new    | Users and ghosts                                                                                                       |
| Groups    | `GET /admin/groups/:id/expenses`                       | new    | Counts by default; rows need `reason`                                                                                  |
| Groups    | `GET /admin/groups/:id/cycles` and `/cycles/:cycle_id` | new    | Rounds, debts, fines, contract signatures, draw commitment (hash only)                                                 |
| Groups    | `GET /admin/groups/:id/events`                         | new    | `DomainEvent` timeline                                                                                                 |
| Payments  | `GET /admin/payments`                                  | new    | Filters: `status`, `kind`, `provider`, `from`, `to`, `duplicates`                                                      |
| Payments  | `POST /admin/payments/:id/confirm` and `/fail`         | new    | Thin wrappers that look up `provider_ref` and run the existing manual pipeline                                         |
| Payments  | `POST /admin/payments/:id/refund`                      | new    | Records a refund (Entitlement `REFUNDED`), no money movement                                                           |
| Payments  | `POST /subscriptions/manual-confirm`                   | exists | Needs `provider_ref` and `status`; kept for scripts                                                                    |
| Finance   | `GET /admin/subscriptions`, `GET /admin/entitlements`  | new    | Lists with filters                                                                                                     |
| Vouchers  | `/admin/vouchers` CRUD plus `/preview`                 | exists | Add `GET /admin/vouchers/:id/redemptions` (new) and `user_id` in preview                                               |
| Referral  | `GET /admin/referral/activations`, `/stats`            | new    | Fraud watch                                                                                                            |
| Comms     | `GET /admin/sms`                                       | new    | Filters: `status`, `purpose`, `to`, `group_id`                                                                         |
| Comms     | `GET /admin/notifications/deliveries`                  | new    | Filters: `status`, `channel`                                                                                           |
| Config    | `GET /admin/fee-grids`, `POST /admin/fee-grids`        | new    | POST appends a version                                                                                                 |
| Config    | `GET /admin/platform`                                  | new    | Read-only: `FEATURE_PRICING`, `PAYMENT_PROVIDER`, trial days, caps                                                     |
| Audit     | `GET /admin/audit-logs`                                | new    | Filters: `admin_id`, `action`, `target_type`, `target_id`                                                              |

New tables (Prisma):

- `AdminAuditLog` (id, adminUserId, action, targetType, targetId, reason, ip, userAgent, metadata JSON, createdAt). Append only, same philosophy as `DomainEvent`.
- P3 only: `User.adminRole` (enum `SUPER_ADMIN | SUPPORT | FINANCE`, nullable) replacing `ADMIN_PHONES`, and `User.suspendedAt`.

Performance, stated honestly: dashboard aggregates are plain SQL `COUNT`/`GROUP BY` on indexed columns and are fine at beta scale. Do **not** compute them from the event store. Cache each stats endpoint in Redis for 60 s (Redis is already in the stack). Revisit with a materialised daily snapshot table only when a query exceeds roughly 500 ms.

## 6. Security and privacy rules

OWASP A01 (broken access control) is the main risk here: this app can read everyone's phone numbers and debts.

1. **Audit everything written, and every sensitive read.** Sensitive read = unmasked phone, member-level financials, expense rows. Server side, append only.
2. **Reason prompt** for sensitive reads: the client sends `X-Admin-Reason: "ticket support #123"`, the API refuses without it and stores it in the audit log. One dialog, remembered for the page session.
3. **Mask by default** in lists (`+237 6** ** ** 01`).
4. **Read-only except an explicit short list**: confirm or fail payment, record refund, voucher CRUD, revoke session, toggle founder, append fee grid version.
5. **Token storage**: the API issues an opaque bearer token (SHA-256 hashed server side), so there is no httpOnly cookie today. Keep it in `sessionStorage` (cleared on tab close), with a Content-Security-Policy (shipped in report-only mode in `vercel.json` until a real sign-in shows no violations). The sign-in page loads Google reCAPTCHA through Firebase, so "no third-party scripts" does not hold on that origin. Trade-off: readable by any script running there (XSS). The cleaner option is an admin-only httpOnly cookie flow on the API, which costs more backend work and is not worth it for 1 to 3 admins.
6. **Rate limit and lockout** on `/admin/auth/verify-firebase` (phone OTP is the only factor, and Firebase phone auth is SMS based, so SIM swap on an admin phone is the realistic attack). Consider a second factor before roles are introduced (P3).

## 7. Front-end plan (this repo)

Stack stays as is: Vue 3, shadcn-vue, Tailwind, TanStack Query/Table/Form, Zod, ofetch, Unovis charts, vue-i18n (fr default).

- **Auth**: add the `firebase` web SDK (phone auth with invisible reCAPTCHA), call `POST /admin/auth/verify-firebase`, store the session token, `Authorization: Bearer`. Replace the mock `useAuth` and `isLogin` store. Pages `otp-request` and `otp-verify` already exist in the template.
- **HTTP**: one `apiFetch` wrapper that unwraps the envelope, maps `status: 'error'` to typed errors, and redirects to login on 401.
- **Services**: `src/services/api/<domain>.api.ts` (users, groups, payments, stats, vouchers...), response types generated from the API Swagger JSON at `/docs-json` to avoid hand-written drift. Query keys per domain.
- **Routing**: file based (`vue-router` typed routes already used). `meta.auth = true` on everything except `/auth/*`. Permission meta (`meta.requires: 'finance'`) wired now, enforced fully in P3.
- **Reuse from the template**: `data-table` (filters, pagination, view options), `BasicPage`, `ConfirmDialog`, sheets (vaul), command menu (global phone search with Cmd+K is the best support shortcut in the whole app).
- **Tests** (AGENTS.md requires them for core logic): Vitest for the envelope unwrapping, money and phone formatters, filter-to-query serialisation, and the auth guard.

## 8. Phasing

| Phase | Scope                                                                                  | Backend needed                                                                     |
| ----- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| P0    | Real auth, shell and navigation cleanup, **vouchers UI**, payments "A confirmer"       | `/admin/auth/verify-firebase`, `GET /admin/payments`, confirm wrapper, audit table |
| P1    | Dashboard (KPIs, funnel, timeseries), users list and detail, session revoke            | stats and users endpoints                                                          |
| P2    | Groups list and detail, tontine cycle page, inbox, SMS and notification logs, referral | groups, cycles, inbox, comms endpoints                                             |
| P3    | Fee grids, platform read-only page, admin roles, suspend, 2nd factor, exports          | `adminRole`, `suspendedAt`, fee-grid POST                                          |

Rationale for the order: P0 exercises the whole stack end to end (auth, CORS, envelope, forms, tables) on endpoints that mostly exist, and the manual payment queue is the only thing that blocks revenue once pricing is switched on.

## 9. Open questions (answers change the design)

1. How many admins, and do they need different rights (support vs finance)? Decides whether roles move to P1.
2. Is `FEATURE_PRICING` going live at launch? If not, Finance pages are P2 and the dashboard revenue block is hidden.
3. Expected scale at 6 months (users, active tontines)? Decides caching versus snapshot tables.
4. Which origin will host the admin (Vercel, subdomain of `meragix.dev`)? Needed for CORS and CSP.
5. Is the staging base URL `https://tallyno.meragix.dev/api/v1` and does `/docs` expose the current build? I inferred it from `.env.staging.example`, not from a live call.
