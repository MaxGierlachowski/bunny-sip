# Product analytics (OpenPanel)

Dashboard: https://bunny-sip-analytics.hosting.home.mxgi.io (login: `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the Dokploy
environment of "Bunny Sip Analytics"). OpenPanel 2.3 is the newest version with public Docker images.

## How it works

- **App** (`app/src/lib/analytics.ts`): `track(name, props)` queues an event and sends it to OpenPanel. Opt-in: the
  question comes on the first start (`features/analytics/consent-sheet.tsx`), the switch is in Settings > App. Before a
  yes nothing leaves the phone, a no drops everything. Users who say no are missing in all app numbers; exact downloads
  are in App Store Connect and the Play Console.
- **Server** (`server/src/analytics.ts`): trials, renewals, cancellations and revenue from RevenueCat webhooks. The app
  stores its random analytics id as RevenueCat attribute `analytics_id`, so these events join the same person's funnel.
  Without consent they carry no id.
- **Never send** drink types or amounts, body data, names, e-mail addresses, account ids or free text. A new kind of data
  needs an update of `site/privacy.html` and the store privacy answers (`store/app-store.md`, `store/listing.md`).
- Only builds with `EXPO_PUBLIC_ANALYTICS_URL` track (the release workflows set it). Development, tests and web do not.

## Events

| Event | Properties | When |
| --- | --- | --- |
| `app_installed` | | First start of a new user |
| `app_opened` | `plus` (yearly, monthly, trial, none), `signed_in` | Start, or back after 5 minutes |
| `screen_view` | `__path` (route pattern) | Every screen |
| `onboarding_step` | `step` (hello, goal, rhythm, reminders, plan) | Step shown |
| `reminders_answered` | `granted` | Reminder step |
| `onboarding_completed` | `skipped` | Onboarding left |
| `paywall_viewed`, `paywall_plans_viewed` | `placement` | Paywall page 1, page 2 |
| `paywall_plan_selected` | `placement`, `plan` | Plan tapped |
| `paywall_closed` | `placement`, `step` (benefits, plans) | Closed without buying |
| `plus_sheet_viewed` | `placement`, `item` | Plus sheet of a locked item |
| `shop_viewed` | | Coin and box shop |
| `purchase_started`, `_completed`, `_cancelled`, `_failed` | `kind` (plan, product), `product`, `placement`, `trial`, `code` | Buy button and its result |
| `box_opened` | `rarity`, `source` | Mystery box |
| `item_bought` | `item` | Bought with coins |
| `drink_logged` | `source` (app, widget, reminder) | Drink logged |
| `goal_reached` | | Daily goal, once a day |
| `signed_up`, `signed_in` | | Account |
| `trial_started`, `subscription_started`, `trial_converted`, `subscription_renewed`, `subscription_cancelled`, `subscription_expired`, `billing_issue`, `pack_bought`, `pack_refunded` | `product`, `plan`, `store`, `reason`, `country`, `trial`, `sandbox`, `usd_cents` | Server, from RevenueCat |
| `revenue` | as above, `__revenue` | Server, US cents, no sandbox purchases |

Every app event also has `release`, `country` (device setting), system and device model.

## Dashboards

`analytics/dashboards.ts` creates "Überblick", "Funnels", "Umsatz und Abos" and "Nutzung" once. Change them in
OpenPanel afterwards; a new dashboard file only applies to an empty project.

## Setup on Dokploy

1. Compose service from this repository, path `analytics/docker-compose.yml`, watch path `analytics/**`.
2. Environment: `DASHBOARD_URL` (no trailing slash), `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `CLICKHOUSE_PASSWORD`,
   `COOKIE_SECRET`, `ENCRYPTION_KEY` (64 hex characters), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SERVER_CLIENT_SECRET`. Only letters
   and digits in the passwords, they end up in URLs.
3. Domains, same host: `/` to `op-dashboard` port 3000, `/api` to `op-api` port 3000 with "strip path".
4. Bunny Sip API: file mount `/app/analytics.env` with `ANALYTICS_URL=https://<host>/api` and
   `ANALYTICS_SECRET=<SERVER_CLIENT_SECRET>`, then deploy.

`setup.ts` creates the login, project and clients before the API is reachable, so nobody else can register first.
