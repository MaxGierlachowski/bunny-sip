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
10 failed sign ins lock the email for 15 minutes, and `/api/sync` + `/api/me` take 120 requests per minute.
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
Everything else (deleting the account, approving other devices, profile and session management) answers `403` for a watch token.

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

## Other endpoints

| Route | Auth | Answer |
| --- | --- | --- |
| `GET /api/health` | no | `{"ok":true,"db":true}` |
| `GET /api/me` | bearer | `{"id":"…","email":"hop@example.com","name":"Hop"}` |
| `DELETE /api/me` | bearer (phone) | `{"ok":true}`. Deletes the account, sessions, paired watches and all entries and settings (GDPR). `403` with a watch token. |

Cookie sessions (browsers) on `POST /api/sync` and `DELETE /api/me` need an `Origin` from the trusted list (`403` otherwise), like Better Auth's own CSRF check.
Errors are always JSON `{"error": "…"}` (Better Auth routes: `{"message","code"}` or `{"error","error_description"}`), never stack traces.

## Deploy on Dokploy

1. Create a project, add a **Compose** service, source: this GitHub repository, compose path `./docker-compose.yml`.
2. **Environment**: `BETTER_AUTH_SECRET=<openssl rand -hex 32>`, `PUBLIC_URL=https://bunny.example.com` (`TRUST_PROXY=true` is the default).
3. **Domains**: add `bunny.example.com`, service `api`, container port `8787`, HTTPS on (Let's Encrypt).
4. Deploy. The named volume `bunny-data` (mounted at `/data`) keeps the SQLite database across deploys. Back it up from
   Dokploy (Volume Backups) or with `sqlite3 /data/bunny-sip.db ".backup …"`.
5. Check `https://bunny.example.com/api/health`. The image runs as the `node` user and has a Docker health check on the same route.

Security notes and the deployment checklist: [`docs/SECURITY.md`](../docs/SECURITY.md).

Locally: `BETTER_AUTH_SECRET=$(openssl rand -hex 32) docker compose up --build`, API on `http://127.0.0.1:8787`.
