# Product analytics (OpenPanel)

Bunny Sip sends to the shared OpenPanel that all apps use: dashboard https://analytics.hosting.home.mxgi.io, API
https://analytics.hosting.home.mxgi.io/api. OpenPanel itself runs directly in Dokploy and is not part of this repository.
Bunny Sip has its own project "Bunny Sip" there with two write clients:

| Client | Id | Used by |
| --- | --- | --- |
| App | `7b0a52c6-3f0e-4c55-9d1c-5a2f1f7f6a01` | `app/src/lib/analytics.ts`, public, may only send events (no secret, CORS off) |
| Server | `7b0a52c6-3f0e-4c55-9d1c-5a2f1f7f6a02` | `server/src/analytics.ts`, with secret, sends purchases and revenue |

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
- Only builds with `EXPO_PUBLIC_ANALYTICS_URL` track. The release workflows (`android.yml`, `play.yml`, `ios.yml`) take the
  repository variable `ANALYTICS_URL`, default `https://analytics.hosting.home.mxgi.io/api`. Development, tests and web do
  not track.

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

## Server

The Dokploy application "API" in the project "Bunny Sip" has `ANALYTICS_URL=https://analytics.hosting.home.mxgi.io/api`
and `ANALYTICS_SECRET` (the secret of the "Server" client). Without them the server sends nothing.

## Dashboards

`analytics/dashboards.ts` describes "Überblick", "Funnels", "Umsatz und Abos" and "Nutzung" and creates them once in an
empty project. Run it inside the API container of the shared OpenPanel (the project id is in the dashboard URL, default
`bunny-sip`):

```sh
docker cp analytics/dashboards.ts <openpanel-api-container>:/app/packages/db/bunny-sip-dashboards.ts
docker exec -w /app/packages/db -e PROJECT_ID=<project id> <openpanel-api-container> ./node_modules/.bin/jiti bunny-sip-dashboards.ts
```

Change the dashboards in OpenPanel afterwards; the script does nothing for a project that has dashboards.
