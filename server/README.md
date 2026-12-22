# Bunny Sip API

Hono on Node 24 (native TypeScript), Better Auth 1.7 (email + password, bearer, expo, device authorization), `node:sqlite`.
One SQLite file in `DATA_DIR`. Better Auth tables are created and migrated at startup, so a fresh volume just works.

```sh
npm ci
npm start            # node src/index.ts, http://localhost:8787
npm test             # node:test, in-memory database
npm run typecheck
```

## Environment

| Variable | Default | Notes |
| --- | --- | --- |
| `BETTER_AUTH_SECRET` | none | **Required in production** (`NODE_ENV=production`, set in the Docker image): the server refuses to start without it or with fewer than 32 characters. Outside production a random secret is used, with a warning. Generate one with `openssl rand -hex 32`. |
| `PUBLIC_URL` | `http://localhost:$PORT` | Public address of the API, e.g. `https://bunny.example.com`. Use https in production (a warning is logged otherwise). |
| `PORT` | `8787` | |
| `DATA_DIR` | `./data` (`/data` in Docker) | SQLite file `bunny-sip.db`. |
| `TRUST_PROXY` | `false` (`true` in docker-compose) | Take the client IP for rate limits from `X-Real-IP` / `X-Forwarded-For` (last hop). Only behind a proxy that sets them (Traefik in Dokploy); the headers are ignored when the connection does not come from a private network address. |
| `TRUSTED_ORIGINS` | empty | Extra comma separated web origins for CORS and auth. Always allowed: `bunnysip://`; outside production also `http://localhost:8081`, `http://localhost:4173`, `http://127.0.0.1:4173`. |
| `FIREBASE_SERVICE_ACCOUNT` | none | Firebase service account JSON as one string (`project_id`, `client_email`, `private_key`; Firebase console → Project settings → Service accounts → Generate new private key). Enables friend push notifications via FCM HTTP v1. Without it push is off (logged once at startup); everything else works. Keep it secret like `BETTER_AUTH_SECRET`. |
| `REVENUECAT_WEBHOOK_SECRET` | none | The Authorization header value set for the webhook in RevenueCat (Project → Integrations → Webhooks, URL `https://<server>/api/store/revenuecat`), e.g. `openssl rand -hex 32`; `Bearer <value>` works too. Without it `POST /api/store/revenuecat` answers `503` and no purchases reach the server. Keep it secret. |
| `CHATWOOT_URL`, `CHATWOOT_INBOX_IDENTIFIER`, `CHATWOOT_HMAC_TOKEN`, `CHATWOOT_WEBHOOK_SECRET` | none | Support chat through the shared Chatwoot: its address (`https://support.hosting.home.mxgi.io`), the identifier and HMAC token of an API inbox with identity validation, and the secret last path segment of the account webhook `https://<server>/api/support/chatwoot/<secret>` (event `message_created`). Without them `/api/support/*` answers `503` and the app hides the chat. |
| `REVENUECAT_API_KEY` | none | Recommended RevenueCat secret API key (`sk_…`, v1). The server reads the user's Plus status from `GET https://api.revenuecat.com/v1/subscribers/{id}` after every webhook (instead of trusting event order) and on `GET /api/store` (at most every 10 minutes per user). Needed for a guest who buys Plus and signs up later: RevenueCat links the purchase to the account without a webhook, so only this refresh tells the server. Keep it secret. |
| `ANALYTICS_URL`, `ANALYTICS_SECRET` | none | The shared OpenPanel API (`https://analytics.hosting.home.mxgi.io/api`) and the secret of Bunny Sip's "Server" client. Purchases from RevenueCat webhooks are sent there; nothing is sent without them. See `docs/analytics.md`. |

## Authentication

All auth routes live under `/api/auth/*` (Better Auth). Bodies are JSON (`Content-Type: application/json`).

**Sign up** `POST /api/auth/sign-up/email`

```json
{ "email": "hop@example.com", "password": "carrots123", "name": "Hop" }
```

Password length 8 to 128. Answer `200`:

```
set-auth-token: vjIqTjPxU3NObzuq87qXdVyfH6BkexEO.rVmirHoKzvvvULR5dTaCbQq+pwVhadSLMVLNbX2Nwks=
```
```json
{ "token": "vjIqTjPxU3NObzuq87qXdVyfH6BkexEO",
  "user": { "id": "hm5XEyThzrkodPf3cH5yCnfgZNeBFB37", "name": "Hop", "email": "hop@example.com", "emailVerified": false, "image": null, "createdAt": "…", "updatedAt": "…" } }
```

Errors: `400` (invalid email, password too short), `422 {"code":"USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"}`.

**Sign in** `POST /api/auth/sign-in/email` with `{ "email", "password" }`. Answer `200` with the same `set-auth-token` header and
`{ "redirect": false, "token": "…", "user": { … } }`. Wrong email or password: `401 {"message":"Invalid email or password","code":"INVALID_EMAIL_OR_PASSWORD"}`.

**Sign out** `POST /api/auth/sign-out` with the bearer header. **Session** `GET /api/auth/get-session` returns `{ session, user }` or `null`.

### Bearer token

Store the value of the `set-auth-token` response header (signed token, preferred) and send it on every request:

```
Authorization: Bearer <token>
```

The raw `token` from the JSON body works too. The header is exposed to browsers via CORS (`Access-Control-Expose-Headers: set-auth-token,X-Retry-After`).
Sessions last 90 days and slide forward on use. An invalid or expired token gives `401 {"error":"Unauthorized"}`: sign in again.
The session cookie (Expo client `authClient.getCookie()`) is accepted as well.

### Rate limits

Better Auth's limiter is on for every `/api/auth/*` request, per client IP, stored in SQLite: 100 requests per 60 s overall,
sign in 3 per 10 s, device codes 10 per 60 s, device verification 5 per code lifetime. On top of that, per account:
10 failed sign ins lock the email for 15 minutes, and `/api/sync`, `/api/me`, `/api/store`, `/api/shop/*`, `/api/friends/*` and `/api/push/*` share 120 requests per minute.
Over a limit: `429` with `X-Retry-After: <seconds>`. Bodies of `/api/auth/*` requests are capped at 16 KB (`413`).

## Watch pairing (device authorization, RFC 8628)

Client id: `bunny-sip-wear` (other ids get `400 invalid_client`). Codes live 10 minutes, poll interval 5 s.

**1. Watch requests a code** `POST /api/auth/device/code`

```json
{ "client_id": "bunny-sip-wear" }
```
```json
{ "device_code": "ReAIOuCZxDRGh67a4STeEyQ1baSKiKsl6C6IodKc", "user_code": "XQ6HLV8W",
  "verification_uri": "bunnysip://connect-watch",
  "verification_uri_complete": "bunnysip://connect-watch?user_code=XQ6HLV8W",
  "expires_in": 600, "interval": 5 }
```

The watch shows `user_code` (8 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, may be shown as `XQ6H-LV8W`; dashes,
spaces and lower case are accepted) and can render `verification_uri_complete` as a QR code that opens the phone app.

**2. Watch polls** `POST /api/auth/device/token` (JSON only) every `interval` seconds:

```json
{ "grant_type": "urn:ietf:params:oauth:grant-type:device_code", "device_code": "ReAIOuCZ…", "client_id": "bunny-sip-wear" }
```

| Answer | Meaning |
| --- | --- |
| `400 {"error":"authorization_pending","error_description":"Authorization pending"}` | keep polling |
| `400 {"error":"slow_down", …}` | polled faster than `interval`, add 5 s |
| `400 {"error":"access_denied", …}` | the user denied, stop |
| `400 {"error":"expired_token", …}` | code expired, request a new one |
| `400 {"error":"invalid_grant", …}` | unknown or already used device code, start over |
| `200 {"access_token":"tpbXFGc1zf9Uk8KgyOKLs3GCsoVSH5Ru","token_type":"Bearer","expires_in":7776000,"scope":""}` | done |

`access_token` is a session token with a narrow scope: `/api/sync`, `GET /api/me`, `/api/auth/get-session` and `/api/auth/sign-out`.
Everything else (deleting the account, approving other devices, profile and session management, friends, push tokens) answers `403` for a watch token.

**3. Phone approves** (signed in, Settings → Connect watch, or opened via `bunnysip://connect-watch?user_code=…`). Two calls, both with the phone's bearer header:

1. Claim and check: `GET /api/auth/device?user_code=XQ6HLV8W` →
   `200 {"user_code":"XQ6HLV8W","status":"pending","client_id":"bunny-sip-wear","scope":null}`
   (`400 {"error":"invalid_request","error_description":"Invalid user code"}` for a wrong code). This binds the code to the signed-in user.
2. `POST /api/auth/device/approve` with `{ "userCode": "XQ6HLV8W" }` → `200 {"success":true}`,
   or `POST /api/auth/device/deny` with the same body.

## Sync

`POST /api/sync`, bearer protected, body up to 1 MB. Types are `SyncRequest` / `SyncResponse` in `shared/types.ts`.

```json
{ "cursor": 0,
  "entries": [{ "id": "0193a1b2-0000-7000-8000-000000000001", "drink": "water", "amountMl": 250,
                "loggedAt": "2026-12-07T08:00:00Z", "updatedAt": "2026-12-07T08:00:00Z", "deletedAt": null }],
  "settings": null }
```
```json
{ "cursor": 1,
  "entries": [{ "id": "0193a1b2-0000-7000-8000-000000000001", "drink": "water", "amountMl": 250,
                "loggedAt": "2026-12-07T08:00:00.000Z", "updatedAt": "2026-12-07T08:00:00.000Z", "deletedAt": null }],
  "settings": null }
```

Rules:

- Send `cursor` from the last answer (`0` the first time) and every entry changed locally since then, plus `settings` if they changed.
- A pushed entry or settings object is stored only if its `updatedAt` is newer than the server copy (last write wins, equal is ignored).
- The answer holds every row of this user with a server version above `cursor`: changes from other devices, tombstones and the rows just pushed
  (only those that won). `settings` is `null` when they did not change since `cursor`. Apply the answer, then store the new `cursor`.
- Delete = push the entry with `deletedAt` set (and a new `updatedAt`). Tombstones are kept and synced.
- Timestamps are returned normalised to UTC with milliseconds (`2026-12-07T08:00:00.000Z`). `deletedAt` is always present (`null` or a date).
- A cursor ahead of the server (the server database was replaced) returns everything again.
- Cursors count per account, so they reveal nothing about other users' activity.
- An account keeps at most 100,000 entries (tombstones included); a push beyond that is rolled back with `413 {"error":"Entry limit reached"}`.
- Validation (`400 {"error":"Invalid sync request","issues":[…]}`): `id` 1 to 64 chars (UUID v7 recommended), `drink` one of `DRINK_IDS`,
  `amountMl` integer 1 to 5000, ISO 8601 dates with offset, at most 1000 entries per request, settings as in `Settings`
  (times `HH:mm`, `intervalMin` 60/90/120/180, up to 20 cups). Larger backlogs: push in chunks of 1000. Body over 1 MB: `413`.
- Requests are idempotent and safe to retry.
- `status` (`FriendStatus`, optional): today's numbers for friends, computed on the phone. Kept when its `updatedAt` is newer than the stored one.
  Validation: `dayKey` / `weekKey` `YYYY-MM-DD`, `todayMl` integer 0 to 1,000,000, `goalMl` 1 to 20000, `weekWalked` 0 to 6,
  `streakDays` 0 to 100,000, `coins` integer ±1,000,000. `settings.friendAlerts` is an optional boolean.
- Every answer carries `gifts: { "received": 0, "sent": 0 }`, the account's all time gift totals (coins = earned − spent + received − sent + `store.coins`).
- Every answer carries `store` (`StoreState`, see [Store](#store)).
- Friend pushes after a sync (never delay or fail it): a new, not deleted entry logged within the last 3 hours tells each friend
  (at most once per friend every 2 hours, with the newest such drink's ml); a status reaching its goal (`todayMl >= goalMl`, below
  or unknown before for that `dayKey`) tells each friend once per `dayKey`. Friends with `friendAlerts: false` get neither.

## Friends

Bearer protected, phone only (`403` for watch tokens), JSON bodies up to 16 KB. Types in `shared/types.ts`. E-mail addresses are never returned.
Errors: `400 {"error","code"}` (`INVALID_REQUEST`, `SELF`, `FRIEND_LIMIT`, `INSUFFICIENT_COINS`), `403 NOT_FRIENDS`, `404 NOT_FOUND`, `429 TOO_MANY_REQUESTS` (with `X-Retry-After`).

| Route | Body | Answer |
| --- | --- | --- |
| `GET /api/friends` | | `FriendsResponse`: friends (profile, `status` or `null`, `balance` = coins + store coins + received − sent), `incoming` and `outgoing` requests (newest first), the latest 20 gifts |
| `POST /api/friends/search` | `{ "email" }` | `FriendSearchResponse` `{ user: PublicProfile \| null, relation }`. Exact address only (case and surrounding spaces ignored). 20 searches per hour per account. |
| `POST /api/friends/requests` | `{ "userId" }` | `{ "relation": "outgoing" }` and a `request` push. If that user already asked, `{ "relation": "friends" }` and an `accepted` push to them. Asking yourself `400 SELF`, unknown user `404`. At most 200 friends plus open requests per account (`400 FRIEND_LIMIT`, checked for both sides). |
| `POST /api/friends/requests/:id/accept` | | `{ "relation": "friends" }`, `accepted` push to the requester (`:id`). `404` without an open request from `:id`. |
| `POST /api/friends/requests/:id/decline` | | `{ "relation": "none" }` (no push) |
| `DELETE /api/friends/:id` | | `{ "relation": "none" }`. Ends the friendship or cancels an outgoing request (no push). |
| `POST /api/friends/:id/gift` | `{ "amount": 1…1000 }` | `{ "gifts": GiftTotals }` of the sender, `gift` push. Friends only. `400 INSUFFICIENT_COINS` above the sender's balance (own `status.coins` + store coins + received − sent). |
| `POST /api/friends/:id/nudge` | | `{ "ok": true }`, `nudge` push. Friends only, once an hour per pair (`429`). |

Profiles (`PublicProfile`): `name` is the account name, `bunnyName` / `fur` / `outfit` come from the user's synced settings (`""` / `null` before the first settings sync).
`relation` is one of `none`, `self`, `friends`, `outgoing`, `incoming`.

## Store

Plus, coin packs and mystery boxes are sold through RevenueCat (entitlement `plus`, products in `shared/shop.ts` `PRODUCTS`).
The app logs in to RevenueCat with the Better Auth user id; RevenueCat tells the server about purchases by webhook.
Types `StoreState`, `PlusStatus` and `BoxResult` are in `shared/types.ts`.

| Route | Auth | Body | Answer |
| --- | --- | --- | --- |
| `POST /api/store/revenuecat` | `Authorization: <REVENUECAT_WEBHOOK_SECRET>` | RevenueCat webhook `{ "api_version", "event" }`, up to 64 KB | `{ "ok": true }`. `401` wrong secret, `400` no `event.id` / `event.type`, `503` secret not configured. |
| `GET /api/store` | bearer | | `StoreState`. With `REVENUECAT_API_KEY` the Plus status is first refreshed from RevenueCat (at most every 10 minutes per user). |
| `POST /api/shop/box` | bearer (phone) | `{ "source": "bought:1", "owned": ["party-hat", …] }` | `BoxResult` `{ source, item, rarity, coins, store }`. `409 NO_BOX` when the source is not a closed box of this user, `403 PLUS_REQUIRED` for `bonus:` and `challenge:` sources without Plus, `429` after 60 opens per hour. |

Webhook rules:

- Every event is stored once by `event.id` (retries and duplicates change nothing). The account is the first of `app_user_id`,
  `original_app_user_id` and `aliases` that is one of our users; events of unknown (anonymous) ids are stored and ignored.
- Plus (`entitlement_ids` contains `plus` or the product starts with `plus`): `INITIAL_PURCHASE`, `RENEWAL`, `PRODUCT_CHANGE`,
  `UNCANCELLATION`, `SUBSCRIPTION_EXTENDED`, `REFUND_REVERSED` and `CANCELLATION` set Plus active until `expiration_at_ms`
  (so a cancelled subscription stays active until it runs out), `BILLING_ISSUE` until `grace_period_expiration_at_ms`, `EXPIRATION` ends it.
  `plan` comes from the product id (`yearly` / `monthly`), `trial` from `period_type: TRIAL`. An event older than the stored status is ignored.
  `TRANSFER` moves the Plus status from `transferred_from` to `transferred_to`; from an unknown (anonymous) id only the REST refresh can set it.
- `NON_RENEWING_PURCHASE` of a coin pack credits its coins (+20 % while Plus is active), of a box pack its boxes, once per `transaction_id`.
  Sandbox purchases count and are flagged. A `CANCELLATION` of a coin or box pack (refund) takes it back.
- With `REVENUECAT_API_KEY` the Plus status is then replaced by RevenueCat's own (`GET /v1/subscribers/{id}`); a failed call keeps the event's status.
- Events of unknown app user ids are deleted after 30 days.

`StoreState.coins` = coin packs + 150 Plus coins per calendar month (UTC, granted on the first store read, sync or webhook of the month while Plus
is active) + coins paid out by boxes. Box sources are `bought:<n>` (1 to `boxesBought`), `bonus:<weekKey>` (`settings.bonus[weekKey] >= 1`, this week or up to 8 weeks back) and
`challenge:<YYYY-MM:id>` (a claimed challenge with a box reward, this or last month; months and weeks by UTC with a day of slack), from the synced settings; `shared/shop.ts` `rollBox` picks the item with Plus
or free odds, never one in `owned`, the synced wardrobe, earlier box wins or challenge items, and pays coins when every item of the rolled rarity is owned.

## Push notifications

| Route | Body | Answer |
| --- | --- | --- |
| `POST /api/push/token` | `{ "token": "<FCM token>", "platform": "android" \| "ios", "lang": "de" \| "en" }` | `{ "ok": true }`. Upsert; a token registered by another account moves to this one. The newest 10 tokens per account are kept. |
| `DELETE /api/push/token` | `{ "token" }` | `{ "ok": true }`. Removes the token if it belongs to this account (call it before signing out). |

Messages go out through FCM HTTP v1 on the Android channel `friends` with high priority: `notification.title` is the sender's account name
(else the bunny name, else `Bunny Sip`), `notification.body` a sentence in the token's `lang`, and `data` is `{ "kind", "friendId" }` with
`kind` one of `request`, `accepted`, `drink`, `goal`, `gift`, `nudge`. Requests ring at most once an hour per pair. Tokens FCM reports as
unregistered are deleted.

## Other endpoints

| Route | Auth | Answer |
| --- | --- | --- |
| `GET /api/health` | no | `{"ok":true,"db":true}` |
| `GET /api/me` | bearer | `{"id":"…","email":"hop@example.com","name":"Hop"}` |
| `DELETE /api/me` | bearer (phone) | `{"ok":true}`. Deletes the account, sessions, paired watches, all entries and settings, store data (webhook events, Plus status, purchases, Plus coins, opened boxes), friendships and requests, gifts (both directions, so friends' totals change), friend status and push tokens (GDPR). `403` with a watch token. |

Cookie sessions (browsers) on `POST`/`DELETE` routes (`/api/sync`, `/api/me`, friends, push, `/api/shop/box`) need an `Origin` from the trusted list (`403` otherwise), like Better Auth's own CSRF check.
Errors are always JSON `{"error": "…"}` (Better Auth routes: `{"message","code"}` or `{"error","error_description"}`), never stack traces.

## Deploy on Dokploy

1. Create a project, add a **Compose** service, source: this GitHub repository, compose path `./docker-compose.yml`.
2. **Environment**: `BETTER_AUTH_SECRET=<openssl rand -hex 32>`, `PUBLIC_URL=https://bunny.example.com` (`TRUST_PROXY=true` is the default),
   optionally `FIREBASE_SERVICE_ACCOUNT=<service account JSON>` for friend push notifications,
   `REVENUECAT_WEBHOOK_SECRET` (and optionally `REVENUECAT_API_KEY`) for purchases.
3. **Domains**: add `bunny.example.com`, service `api`, container port `8787`, HTTPS on (Let's Encrypt).
4. Deploy. The named volume `bunny-data` (mounted at `/data`) keeps the SQLite database across deploys. Back it up from
   Dokploy (Volume Backups) or with `sqlite3 /data/bunny-sip.db ".backup …"`.
5. Check `https://bunny.example.com/api/health`. The image runs as the `node` user and has a Docker health check on the same route.

Security notes and the deployment checklist: [`docs/SECURITY.md`](../docs/SECURITY.md).

Locally: `BETTER_AUTH_SECRET=$(openssl rand -hex 32) docker compose up --build`, API on `http://127.0.0.1:8787`.
