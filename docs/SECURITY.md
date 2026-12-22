# Bunny Sip security review

Review of 2026-12-07 against OWASP ASVS 5.0 (L1, parts of L2), OWASP MASVS 2 and the Better Auth 1.7 security docs
(checked against the installed `better-auth@1.7.30` source). Scope: `server/`, `Dockerfile`, `docker-compose.yml`,
`app/src/lib/{api,auth,appUpdate}.ts`, the generated Android manifest, `wear/app/src/main`.

## Threat model

**Assets.** Account credentials, bearer session tokens (phone and watch), the drink history and settings
(personal, health adjacent: weight, daily routine), the SQLite volume and its backups, the APK update channel.

**Actors.**

| Actor | Can | Main controls |
| --- | --- | --- |
| Internet attacker | Call every public route, guess passwords and watch codes, flood requests | Better Auth limiter per IP, per account sign in throttle, per account API limit, body and entry caps |
| Other account on the same server | Sync, observe its own cursors | User isolation in every query, per user cursors |
| Network attacker | Read or change plain http traffic | https only (app release builds, Android and Wear OS block cleartext), HSTS |
| Phisher | Send a `bunnysip://connect-watch?user_code=` link, point the app at an evil server | Manual confirm on the phone, narrow watch token scope, token bound to its server, store builds cannot change the server |
| Lost or stolen watch | Use the stored token | Token encrypted with a Keystore key, watch scope (no account deletion, no pairing), sign out from the phone |
| Other app on the phone or watch | Start exported components | Only the launcher activity and the Wear tile fallback are exported |
| Server operator | Everything on the host | Out of scope; keep the volume and backups private |
| Cheating user | Fake purchases, open boxes twice, unlock Plus items without paying | Coins, boxes and Plus only from signed RevenueCat webhooks or its REST API; the server rolls every box and records each source once |

**Trust boundaries.** App ⇄ API over https; Traefik ⇄ container on the Docker network (the only place proxy headers are
trusted); phone ⇄ watch only through the server (device authorization, RFC 8628); app ⇄ GitHub releases for updates;
app ⇄ RevenueCat ⇄ Play and App Store for purchases, RevenueCat ⇄ server webhook (shared secret).

## Findings

Severity: High, Medium, Low, Info. Status: **fixed** (with a test), **accepted** (reasoning given) or **reported**
(outside this review's edit scope, owner and file named).

| ID | Sev | Area | Description | Status |
| --- | --- | --- | --- | --- |
| S-01 | High | Release signing | Phone and watch release APKs fall back to the publicly known debug key when the `ANDROID_KEYSTORE_BASE64` secret is missing (`.github/workflows/android.yml:58`, `app/plugins/withUploadSigning.js:7`, `wear/app/build.gradle.kts:50`). Anyone could sign a malicious APK that Android installs as an update over the real app (data and token theft). The self updater relies on exactly this signature check. | **reported**: fail the release job when the secret is empty; sign releases with the upload key only. |
| S-02 | Medium | Device authorization | The token a watch got from the device flow was a full session: it could delete the account, approve other devices, change the profile and list or revoke sessions. | **fixed**: sessions created by `/device/token` are tagged `client=watch`; they may only use `/api/sync`, `GET /api/me`, `get-session`, `sign-out` (403 otherwise). |
| S-03 | Medium | Rate limits | With `TRUST_PROXY=true`, `X-Real-IP` / `X-Forwarded-For` were trusted from any peer: if the port were reachable directly, each request could claim a new address and skip all limits. Invalid values ended up in one shared bucket. | **fixed**: proxy headers count only from a private network peer (Traefik on the Docker network) and only if they are a valid IP. |
| S-04 | Medium | DoS | `/api/sync` and `/api/me` had no rate limit (Better Auth only limits `/api/auth/*`) and no storage cap: 1 MB per request without end could fill the disk. Auth request bodies were unbounded. | **fixed**: 120 requests/min per account, 100,000 entries per account (`413`, rolled back), 16 KB auth bodies, device codes 10/min per IP. |
| S-05 | Medium | App, token handling | The server address could change while a token was stored, which would send the token to the new server. | **fixed** (`app/src/lib/auth.ts`): a new address signs out first (revoking at the issuing server); sign in stores the token with the address that issued it. |
| S-06 | Medium | App, TLS | Any `http://` address was accepted: passwords and tokens in clear on web and iOS. | **fixed** (`app/src/lib/api.ts`): release builds refuse non https addresses except localhost, private IPv4 ranges and `.local` (code `INSECURE_URL`), before sending anything. Android release builds also block cleartext (only the debug manifest allows it). |
| S-07 | Medium | Device authorization | Device flow phishing: an attacker sends `bunnysip://connect-watch?user_code=<attacker's code>`; if the victim taps Connect, the attacker's watch is signed into the victim's account (read and add drinks). | **reported** to the app owner: `ConnectWatchScreen.tsx:32` prefills the code from the link; show "Only connect a watch you are holding, the code must match its screen" when opened from a link. Impact limited by S-02 and the 10 minute code lifetime. |
| S-08 | Low | Privacy | The sync cursor was one server wide counter: polling it showed when other users synced. | **fixed**: per user counters (`user_version`), seeded above the old global value so cursors held by clients never skip rows. |
| S-09 | Low | CSRF | `/api/sync` and `DELETE /api/me` call `auth.api.getSession`, which skips Better Auth's origin check, and accept the session cookie. | **fixed**: cookie authenticated POST/DELETE need a trusted `Origin` (or `expo-origin`), like Better Auth's own routes. Bearer requests are unaffected. |
| S-10 | Low | CORS / origins | `http://localhost:8081`, `:4173`, `127.0.0.1:4173` were trusted in production (Better Auth: no localhost in production). | **fixed**: dev origins only outside `NODE_ENV=production`; add real web origins with `TRUSTED_ORIGINS`. |
| S-11 | Low | Brute force | Sign in was limited per IP only (3 per 10 s), so a botnet could guess one account's password without end. | **fixed**: 10 failed sign ins lock that email for 15 minutes (`429`). Trade off: an attacker can keep a known email locked; existing 90 day sessions keep working. |
| S-12 | Low | Secrets | Any non empty `BETTER_AUTH_SECRET` was accepted in production. | **fixed**: production needs at least 32 characters. |
| S-13 | Low | Data lifecycle | Expired sessions and unpolled device codes stayed in the database for ever. | **fixed**: purged at start and every hour. |
| S-14 | Low | Container | Database file world readable inside the container, root owned writable layers. | **fixed**: `/data` 0700, DB 0600; compose runs read only with `cap_drop: ALL` and `no-new-privileges`; `npm ci --ignore-scripts`. |
| S-15 | Low | Wear | When the Keystore key is gone (data restored onto another watch) the encrypted token stayed, the watch showed "connected" but never synced. | **fixed** (`Bunny.kt`): the session is dropped so the watch can pair again. |
| S-16 | Low | App updates | `appUpdate.ts:28-29` takes the tag from the redirect URL and only checks `Number(tag) > current` (`1e3`, `0x10` pass). The URL is fixed to `github.com/MaxGierlachowski/bunny-sip/releases` and only https, which is correct. | **reported** to the app owner: accept `/^\d{1,6}$/` only. Integrity depends on S-01. |
| S-17 | Low | Android manifest | The release manifest carries `SYSTEM_ALERT_WINDOW` and `READ/WRITE_EXTERNAL_STORAGE` from the template, and `allowBackup="true"` (drink history goes to Google backup; the secure store token is not usable after restore). | **reported** to the app owner: `app.json:24` add `"blockedPermissions"` for these three; decide on backup rules. `REQUEST_INSTALL_PACKAGES` is needed by the self updater. |
| S-18 | Low | App UX | `AccountScreen.tsx:32` shows "enter a server address" for every `config` error, also for `INSECURE_URL`. | **reported** to the app owner: dedicated text for `code === 'INSECURE_URL'`. |
| S-19 | Low | User enumeration | Sign up answers `422 USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`. Sign in does not leak (same error, dummy hash for unknown emails). | **accepted**: Better Auth only hides duplicates with `autoSignIn: false`, which would need a second round trip and breaks the "account exists, sign in" hint and older apps. Sign up is limited to 3 per 10 s per IP; an email address alone is low value here. |
| S-20 | Low | Password policy | 8 to 128 characters, no composition rules (ASVS conform), no breached password check (ASVS 6.2.4). | **accepted**: Better Auth's `haveIBeenPwned` plugin fails closed (sign up breaks when the server has no internet). Enable it if the host has outbound access. |
| S-21 | Info | Sessions | 90 day sliding sessions, no absolute lifetime; Better Auth stores session tokens unhashed. | **accepted**: phone and watch should stay signed in; sign out and account deletion revoke. Treat the volume and backups as secrets. |
| S-22 | Info | Wear | `LogActivity` is exported without a permission (the tile renderer launches it), so any watch app can log 250 ml. | **accepted**: integrity of the user's own log only, no data leaves. Tile and complication services require the system `BIND_*` permissions. |
| S-23 | Info | Sync validation | Dates are only checked for ISO format; a far future `updatedAt` freezes that entry. | **accepted**: affects only the sender's own data. |

### Checked and fine

- **Device authorization**: user codes are 8 characters from a 32 letter alphabet (40 bits, `crypto.getRandomValues`), live 10 minutes,
  `GET /device` is limited to 5 per IP per 10 minutes, approve and deny only work for the user who claimed the code with `GET /device`,
  polling faster than the interval gives `slow_down`, codes are consumed atomically (single use), only client id `bunny-sip-wear` is accepted.
- **Sync API**: every query filters by the session's user id; all SQL uses bound parameters; zod limits ids (1 to 64), amounts (1 to 5000),
  1000 entries per request, `cursor` safe integer; settings are re-serialised from the parsed object (unknown keys dropped, no mass assignment);
  1 MB body limit. `DELETE /api/me` removes entries, settings, cursor, device codes, sessions, accounts and the user.
- **Auth**: scrypt hashes, 32 character random session tokens (the `set-auth-token` value is HMAC signed), cookies `HttpOnly; SameSite=Lax` and `Secure` with an https `PUBLIC_URL`, Better Auth's
  origin check active (it is only skipped with `NODE_ENV=test`).
- **Hardening**: `secureHeaders` (HSTS, nosniff, frame options, CORP/COOP), CORS allowlist, errors are JSON without stack traces, the request
  logger prints method and path only (no query, no headers), Better Auth logs no emails or tokens at its default level (`warn`),
  `/api/health` reveals only `{ ok, db }`, image runs as `node`. `npm audit --omit=dev`: 0 vulnerabilities.
- **App**: token in `expo-secure-store` (Keychain / Keystore), `localStorage` only in the browser build; `EXPO_PUBLIC_*` hold only the default
  API URL and the release number; a 401 signs out locally; deep link codes are normalised to `[A-Z0-9]{0,8}` and never approved without a tap.
- **Support chat (v0.3)**: runs on the shared Chatwoot at https://support.hosting.home.mxgi.io, Bunny Sip has its own API inbox there. `/api/support/*` needs a random device id (UUID, `X-Support-Device`) that only the device knows and is rate limited per device. The server signs the Chatwoot contact identifier with the inbox HMAC token, so nobody can open another device's conversation directly at Chatwoot. The webhook path carries a long random secret (compared in constant time) and only agent replies that are not private notes cause a push.
- **Purchases (v0.2)**: `POST /api/store/revenuecat` answers 503 without `REVENUECAT_WEBHOOK_SECRET` and 401 for a wrong
  Authorization value (constant time compare); events are stored once by id, so a replayed webhook changes nothing.
  `POST /api/shop/box` takes only box sources the account really holds (bought, bonus weeks up to 8 back, challenges of this or
  last month), answers 409 for an opened box and 403 for Plus boxes without Plus, and is limited to 60 opens an hour. Odds are
  server side (`shared/shop.ts`) and published in the app. The app's RevenueCat keys are public SDK keys; the secret
  `REVENUECAT_API_KEY` lives only on the server. `DELETE /api/me` also removes purchases, boxes and Plus status.
- **Wear**: token AES-GCM encrypted with a non exportable Android Keystore key, `allowBackup="false"`, targetSdk 36 (no cleartext, no user CAs),
  server address fixed at build time, no logging of tokens or responses.

## Deployment checklist (Dokploy)

1. **Secret**: `openssl rand -hex 32` → `BETTER_AUTH_SECRET`. Keep it in Dokploy's environment only. Changing it signs everybody out.
2. **`PUBLIC_URL`**: the https address of the domain, e.g. `https://bunny.example.com` (secure cookies, trusted origin). The server warns at start otherwise.
3. **Domain**: add it in Dokploy → Domains for service `api`, port `8787`, HTTPS with Let's Encrypt. Traefik must be the only way in.
4. **Do not expose the port**: keep the compose `ports` bound to `127.0.0.1` (or remove the entry); no host firewall rule for 8787.
5. **`TRUST_PROXY=true` only behind Traefik**. If clients ever connect directly, set it to `false`. Proxy headers are ignored from public peers either way.
6. **`TRUSTED_ORIGINS`**: leave empty unless a web build is hosted; then list its exact https origin.
7. **Backups**: Dokploy → Volume Backups for `bunny-data` (or `sqlite3 /data/bunny-sip.db ".backup /backup/bunny.db"`). Backups hold password hashes
   and live session tokens: encrypt them and restrict access. Test a restore.
8. **Updates**: redeploy for new images regularly (Node and dependency fixes); run `npm audit --omit=dev` in `server/`.
9. **Purchases**: a long random value (`openssl rand -hex 32`) as `REVENUECAT_WEBHOOK_SECRET`, the same value as the webhook's
   Authorization header in RevenueCat; optionally the secret API key as `REVENUECAT_API_KEY`. Both only in Dokploy's environment.
10. **Releases**: set `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEY_PASSWORD` before tagging a release (S-01).
11. **Check**: `curl -sI https://bunny.example.com/api/health` shows `strict-transport-security`; `curl http://<server-ip>:8787/api/health` from outside must fail.
