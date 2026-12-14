# Bunny Sip: Which purchase / subscription layer?

Research date: 2026-12-14. Scope: Plus subscription (yearly 29,99 EUR with 7-day trial, monthly 4,99 EUR), 3 coin packs and 3 mystery box packs (consumables), Expo SDK 58 / RN 0.88 / New Architecture, Android first (Play + GitHub APK), iOS via TestFlight, own Hono + node:sqlite backend with Better Auth accounts.

All facts below come from the sources listed with each section (fetched today). Where a source was unclear or missing, it says so. Repo facts come from reading `/home/user/bunny-sip` (not modified).

---

## 0. Repo facts that shape the decision

- **Accounts are optional.** PLAN.md: "Local first: the app is fully usable offline without an account" and "Optional account (email + password)". Onboarding needs no account.
- **The server address can be changed in the app** (PLAN.md, line 189), so a user may sync with someone else's Dokploy server. Store webhooks can only go to *our* server, so server-granted coins/boxes only work for users on the official server. Entitlement from a hosted service (RevenueCat) works regardless.
- **User ids** are Better Auth ids (random strings, not UUIDs). Apple's `appAccountToken` must be a UUID, so a DIY approach needs an extra per-user UUID column. RevenueCat accepts any non-guessable id under 100 chars without `/`.
- **Coins today** are a client-reported integer in sync (`server/src/sync.ts`: `coins: z.number().int().min(-1_000_000)...`). Server-side truth for bought coins/boxes needs a new ledger table (purchase grants keyed by store transaction id, idempotent) whatever layer is chosen.
- **Two Android channels:** `android.yml` builds GitHub APKs signed with the key alias `upload`; `play.yml` builds the AAB "signed with the upload key, same as for the APKs". `EXPO_PUBLIC_STORE=play` already strips the self-updater (Play policy forbids self-updates: an app may not "modify, replace, or update itself using any method other than Google Play's update mechanism", https://support.google.com/googleplay/android-developer/answer/9888379).
- **Apple review on registration:** App Review has told developers that registration for purchases not tied to account features must be optional ("Apps cannot require user registration prior to allowing access to app content and features that are not associated specifically to the user", forum reports, not official text: https://developer.apple.com/forums/thread/731471, https://developer.apple.com/forums/thread/724336). So "sign up before you can buy Plus" is a rejection risk on iOS. The purchase layer must cope with anonymous buyers and merge them into an account later.

---

## 1. RevenueCat

### Package and Expo SDK 58 compatibility
- `react-native-purchases` latest is **12.3.0** (published 2026-12-14), peer `react-native >= 0.88.0`. https://registry.npmjs.org/react-native-purchases/latest
- **12.0.0 (Nov 27)** breaking changes: "Drop CocoaPods support" (Swift Package Manager required), "Require React Native 0.88", "Expo apps require Expo SDK 58+", static `Purchases` methods became non-enumerable (affects `jest.spyOn`-style mocking). 12.3.0 pins RN 0.88.0 as minimum and tests RN 0.89; native deps Android 11.10.0, iOS 5.110.0, Web 1.83.0. https://github.com/RevenueCat/react-native-purchases/releases
- **The catch on iOS:** Expo SDK 58 still uses CocoaPods by default: "CocoaPods remains the default and supported path"; SPM is experimental and SDK 58 only "lays the groundwork". https://expo.dev/changelog/sdk-58.md . RevenueCat's Expo guide says: "Expo's SPM support is currently experimental" and "If your iOS build still uses CocoaPods to install RevenueCat, use SDK 11." https://www.revenuecat.com/docs/getting-started/installation/expo
- `react-native-purchases@11.1.1` has peer `react-native >= 0.80.0`, so **11.x works on RN 0.88 with CocoaPods**. 11.1.0 (Nov 26) "lets apps opt in to the Test Store in release builds". 11.x uses purchases-hybrid-common 20.x; RevenueCat's Android 11.x SDK targets **Play Billing Library 9.1.0** (https://www.revenuecat.com/docs/sdk-guides/android-native-10x-to-11x-migration). (That RN 11.x maps to Android 11.x is my inference from the hybrid-common version, not stated outright.)
- **Practical choice:** use `react-native-purchases@^11` + `react-native-purchases-ui@^11` (same version, installed with `npx expo install`) until Expo makes SPM the default, then move to 12. Android is not affected by the CocoaPods issue.
- No config plugin needed on SDK 58. Needs a development build. In Expo Go and on web it runs in "Browser Mode" with a Test Store key; `react-native-purchases-ui` shows placeholders there. https://www.revenuecat.com/docs/getting-started/installation/expo
- Web: RN Web is supported (since 9.7.6). Real web purchases need RevenueCat Web Billing (Stripe/Paddle); `getProducts`, `purchaseProduct`, `restorePurchases` don't work on web. https://www.revenuecat.com/docs/getting-started/installation/reactnative , https://www.revenuecat.com/blog/engineering/revenuecat-react-native-sdk-adds-react-native-web-support

### Pricing (2026)
- **Pro plan: free below 2.5K USD monthly tracked revenue (MTR), then 1% of MTR** (so 25 USD at 2.5K). MTR is gross revenue before store fees, including one-time purchases. Months below the threshold cost nothing. "Full feature suite included and free to start"; Growth tools listed include paywalls, web-to-app funnels and A/B/n testing. A card on file is needed once 2.5K MTR is reached. https://www.revenuecat.com/pricing/
- Webhooks: "available on our Pro plan" (which is the free-to-start plan). https://www.revenuecat.com/docs/integrations/webhooks
- Experiments: "available to Pro and Enterprise customers". https://www.revenuecat.com/docs/tools/experiments-v1

### Account linking (appUserID)
- `Purchases.configure({ apiKey, appUserID })` or `Purchases.logIn(id)` later. Custom ids are project-wide, so **the same id on Android and iOS shares entitlements cross-platform**. https://www.revenuecat.com/docs/customers/identifying-customers
- Without an id the SDK creates `$RCAnonymousID:...`. Calling `logIn()` after an anonymous start **merges (aliases)** the anonymous user into the custom id if the custom id is new or has no anonymous alias yet. That is exactly our case: guest buys Plus, later creates an account, purchase follows. Webhooks then carry `original_app_user_id` plus an `aliases` array.
- Recommendations from the doc: use your auth system's id, non-guessable, < 100 chars, no `/`; never email; show the App User ID in settings for support; `logOut()` creates a new anonymous id.
- Restore behavior (project setting): **default "Transfer to new App User ID"**; alternatives "Transfer if there are no active subscriptions" and "Keep with original App User ID" (blocks transfers, "use with caution"). https://www.revenuecat.com/docs/projects/restore-behavior . For an app with accounts, "Transfer if there are no active subscriptions" or the default are reasonable; a `TRANSFER` webhook tells our server.

### Restore and new devices
- Subscriptions: signing in on a new device (`logIn(sameId)`) returns the entitlement from RevenueCat's backend, no store restore needed, cross-platform included. `restorePurchases()` covers store-account-based restore (required button on iOS).
- Consumables: "can only be restored if the app uses an account system with custom App User IDs" (they disappear from the store receipt once finished). https://www.revenuecat.com/docs/getting-started/restoring-purchases . For Bunny Sip, coins/boxes live in our server ledger anyway.

### Consumables, coins and boxes
- Consumables arrive as `NON_RENEWING_PURCHASE` webhooks (product id, transaction id, store, environment, app_user_id). Our server credits coins/boxes idempotently by transaction id / event `id`. Refunds arrive as `CANCELLATION`.
- **In-App Currency (formerly Virtual Currency) exists**: products grant amounts, up to 100 currencies, balances 0 to 2e9, Developer API transactions endpoint with secret key and `Idempotency-Key`, `VIRTUAL_CURRENCY_TRANSACTION` webhooks across the subscription lifecycle and refunds. But: spending from the app is **iOS only** ("Android and the hybrid SDKs don't support it yet"), app-side Authentication is private beta, the feature is "under active development". https://www.revenuecat.com/docs/offerings/in-app-currency
- RevenueCat's own guidance: if you already have a backend currency system, keep it as the authority and update from webhooks, but "the balance shown in RevenueCat may get out of sync with your system if spending occurs outside of RevenueCat". https://www.revenuecat.com/docs/offerings/in-app-currency/faq/balance-source-of-truth.md
- **Verdict:** do not use In-App Currency. Bunny Sip already earns coins in-game, has gifts between friends and needs server-rolled mystery boxes. Keep our ledger as truth; use RC only to sell and verify. (+20% coins for Plus members and the 150 monthly Plus coins are then simple server rules.)

### Webhooks
- Optional static `Authorization` header plus optional HMAC signature header (verify over raw body). At-least-once delivery, dedupe by event `id`. Must answer 200 within 60 s; 5 retries with backoff (~80 min total); manual retry in dashboard; dashboard can send `TEST` events. Recommended pattern: after any webhook call `GET /subscribers/{id}` and store the state. `environment` = `SANDBOX`/`PRODUCTION`. https://www.revenuecat.com/docs/integrations/webhooks
- Event types include `INITIAL_PURCHASE`, `RENEWAL`, `CANCELLATION`, `UNCANCELLATION`, `NON_RENEWING_PURCHASE`, `EXPIRATION`, `BILLING_ISSUE`, `PRODUCT_CHANGE`, `SUBSCRIPTION_PAUSED`, `TRANSFER`, `TEMPORARY_ENTITLEMENT_GRANT`, `VIRTUAL_CURRENCY_TRANSACTION`, `EXPERIMENT_ENROLLMENT`, `EXPERIMENT_EXPOSURE`, `REFUND_REVERSED`, `TEST`. https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields
- Fits our Hono server on Dokploy: one `POST /webhooks/revenuecat` route + one secret env var + one outbound call to the REST API.

### Experiments, paywalls, dashboard
- Experiments test prices, trial presence/length, intro offers, number/mix of products, paywall copy/layout (via Paywalls or Offering metadata), multiple concurrent tests per placement. https://www.revenuecat.com/docs/tools/experiments-v1 . Our planned 7 vs 14 day trial test needs a second store offer/product per platform, then an Offering per variant.
- Paywalls: remotely configured, multi-step paywalls (RN SDK >= 10.6.0), no app release needed. https://www.revenuecat.com/docs/tools/paywalls . We can also keep our own bunny-styled paywall UI and only read Offerings + `offering.metadata` from RC, which still works with Experiments. Our own UI is likely better for the custom 2-step "value then timeline" design in Doop; RC Paywalls are optional.
- Customer Center (manage, cancel survey, win-back) ships in `react-native-purchases-ui`.
- Dashboard: charts (MRR, revenue, trials, conversion, churn, refunds), customer timelines. Experiments results are in the dashboard.

### Testing without stores (CI / agent)
- **Test Store**: built-in fake store, works with no App Store / Play setup; purchases update `CustomerInfo`, entitlements and the dashboard. Shows a modal with "success / failure / cancel"; can be used for "automated integration tests". 1-month subs renew every 5 minutes. A Test Store key in a release build crashes on purpose (RN 11.1.0+ can opt in for internal release builds). https://www.revenuecat.com/docs/test-and-launch/sandbox/test-store
- Web/Expo Go: Browser Mode with Test Store key. Not confirmed whether a full purchase works in our Playwright web build; plan for our own `purchases` module with a web/jest fake regardless.
- Jest: mock `react-native-purchases` module (note 12.x non-enumerable statics; 11.x fine). Server: node:test with recorded webhook JSON fixtures; no RC account needed.

### Lock-in
- Moderate. Store products, subscriptions and users live in the stores; RC holds the mapping app user to transactions. Data export / webhooks to our DB keep our own copy. Leaving means re-implementing verification (section 4). Open-source RC-compatible servers now exist (section 3), which lowers lock-in a bit.
- Privacy: RevenueCat becomes a processor (purchase data + app user id). Update privacy policy and Play Data safety / App Privacy labels; sign the DPA. Do not use email as id.

### Effort for an AI agent
- Low. ~1 to 2 days: `src/lib/purchases.ts` wrapper (configure with anonymous id, `logIn` on sign-in, `logOut` on sign-out, offerings, purchase, restore, customerInfo listener), paywall + Plus sheet in our UI, settings row (status, manage, restore, app user id), server webhook route + ledger + `GET /me/entitlements`, tests with mocks/fixtures. Human-only steps: store products, keys, RC project config, device sandbox test.

---

## 2. Other hosted services (quick)

| Service | Status / package | Expo SDK 58 | A/B | Pricing 2026 | Notes |
|---|---|---|---|---|---|
| **Adapty** | `react-native-adapty` 4.6.0, peer RN >= 0.75 | Works, but on **SDK 58 and earlier iOS needs `useFrameworks: "dynamic"`** via expo-build-properties (or the `iosDisableSPM: true` CocoaPods option, SDK 4.2.3+). Uses PBL 8. Mock mode in Expo Go and web, `makePurchase` simulates success. | Yes (paywalls, flows, onboarding) | Free until 5K USD MTR, then 1% of all MTR (billing continues even if revenue drops later) | Close RC equivalent: customer user id, access levels cross-platform, webhooks, paywall/flow builder. Dynamic frameworks can conflict with other pods (Skia etc.), extra risk. |
| **Qonversion** | Current package `@qonversion/react-native-sdk` (v10+, "New Architecture along with React 19+"); old `react-native-qonversion` 9.0.3 has peer react `^18` | Dev build required; no Expo config plugin or SDK 58 note found | Yes, all features in Pro | Free up to 7K USD MTR, then 0.8% of all MTR; no feature gates | Cheapest at scale, webhooks included. Smaller ecosystem, Expo story less documented. |
| **Superwall** | `expo-superwall` 1.9.2 (official Expo SDK; 1.9.0 moved to SPM, RN 0.75+, Expo 53+) | Supported (no explicit SDK 58 note); Android uses PBL 9.1.0 | Best-in-class paywall A/B/n | Infrastructure (entitlements, purchases, receipt validation, webhooks, analytics) "free at any scale"; paywalls free up to 10K USD/month paywall-attributed revenue, then 1% of that only | Strong for paywall experiments; can run without RevenueCat now. Consumables only basic (`consume()` on Android); no currency/ledger features. Identity + cross-platform entitlement story less mature than RC. https://superwall.com/pricing , https://superwall.com/docs/expo/changelog.md |
| **Apphud** | `@apphud/react-native-apphud-sdk` 5.3.1 | No Expo-58 note found | Pro and up | Free up to 10K MTR **but no A/B and no webhooks**; Pro 0.99% (min 49 USD), Expert 1.19% (min 59 USD) for server webhooks | Webhooks only on Expert, which we need. https://apphud.com/pricing |
| **Purchasely** | `react-native-purchasely` 6.3.0 | No Expo-58 note found | Yes | No public pricing, "Book a meeting" | Enterprise-oriented. https://www.purchasely.com/pricing |
| **Glassfy** | **Dead.** Ceased operations end of 2024. | - | - | - | https://glassfy.io/blog/important-update-glassfy-services-ending-december-2024 |

Sources: https://adapty.io/pricing/ , https://adapty.io/docs/sdk-installation-react-native-expo , https://registry.npmjs.org/react-native-adapty/latest , https://qonversion.io/pricing , https://documentation.qonversion.io/docs/sep-2025-migration-guide-react-native-10.md , https://registry.npmjs.org/expo-superwall/latest , https://superwall.com/docs/expo/guides/using-your-own-backend.md

---

## 3. Open-source / self-hostable

Searched hard. Real projects exist in 2026, but all are very young. Lago / Kill Bill are billing systems for Stripe-style payments and do not validate store IAP; not relevant.

| Project | What it is | Maturity (honest) |
|---|---|---|
| **RevenueDot** (github.com/revenuedot/revenuedot) | "The open-source RevenueCat alternative". Server AGPL-3.0, SDKs MIT. Hono + TypeScript + Postgres; Docker Compose self-host (dashboard :5173, API :3000), image on GHCR, Helm/Terraform. Works with the RevenueCat SDK via a MIT fork `@revenuedot/react-native-purchases` or stock SDK `setProxyURL` (must disable RC response signature verification). RC-compatible webhooks (signed, 5 retries), experiments (control + 3), in-app currencies, charts. Cloud free until 10K USD/month, then 0.5%. | First release **v2026.10.03** (October 2026). 34 stars, 6 forks, ~1,059 commits, claims 1,700 tests and honest "Live/Built/Planned" status labels. App Store + Play said to be tested with sandbox purchases on devices; other stores only against API copies. Not vaporware, but 2 months old, tiny community, AGPL. |
| **openpurr** (github.com/openpurr/openpurr) | Apache-2.0 backend for the **unmodified RevenueCat SDKs** via proxy URL. Lite: Cloudflare Workers + D1; Standard: Go + Postgres. StoreKit 2 + ASSN V2, Play Billing + RTDN, HMAC webhooks, 16 charts. | v0.4.0, pre-1.0, 15 stars, 0 forks, 339 commits, no releases. Out of scope: paywalls, Customer Center, currencies. On Android the stock SDK still sends diagnostics/paywall traffic to RevenueCat. Experimental. |
| **IAPKit** (`packages/kit` in github.com/hyodotdev/openiap) | MIT purchase validation + entitlement service from the expo-iap / react-native-iap maintainers. Bun + Hono server, React dashboard, **Convex** as data store, Fly.io deploy. Hosted at kit.openiap.dev "free for every developer under hosted fair-use safeguards", community-operated, **no SLA**. Self-host needs a Convex project. | Part of an active monorepo (172 stars, 1,589 commits, sponsors Meta, Amazon, Codemagic). Kit itself is new; Convex dependency does not fit our sqlite/Dokploy setup well. |
| **rovenue** (broverse/rovenue) | Listed as AGPL self-hosted subscription + credits platform | GitHub page returned 404 today; cannot assess. |
| Libraries, not services | Apple's official `@apple/app-store-server-library` (Node), `@googleapis/androidpublisher`; onesub (Express middleware + react-native-iap, MIT, activity unknown); PHP/Go libs (readdle, aporat, richzw) | Building blocks for the DIY path. |

Sources: https://github.com/revenuedot/revenuedot , https://github.com/openpurr/openpurr , https://github.com/hyodotdev/openiap/tree/main/packages/kit , https://github.com/hyodotdev/openiap , https://rdygo.com/journal/revenuecat-alternatives-self-hosted/

**Assessment:** None is mature enough to be the money path of a first launch. Interesting fact: RevenueDot and openpurr speak the RevenueCat SDK protocol, so choosing the RevenueCat SDK keeps a self-host exit open later (swap a proxy URL + backend) without rewriting the app.

---

## 4. Native: expo-iap / react-native-iap + own server verification

### Client libraries (OpenIAP monorepo, github.com/hyodotdev/openiap, MIT)
- **expo-iap 6.7.3** (released Dec 10 2026, "Latest"), peers `expo/react/react-native: *`, devDeps built against expo ^58.1.0 + RN 0.88.1. https://registry.npmjs.org/expo-iap/latest , https://github.com/hyodotdev/openiap/releases
- Docs: "SDK 58 (React Native 0.88) is the validated baseline". Config plugin `"expo-iap"` (options `iapkitApiKey`, `modules`, `android.*`). Android artifacts use **Play Billing Library 9.1.0**. Kotlin 2.2.0 default on SDK 58 works. **iOS minimum 16.4 for SDK 57 to 58**. Prebuild adds OpenIAP (StoreKit 2 based openiap-apple) as a Swift package (works alongside CocoaPods). Not in Expo Go; dev build + physical device. https://openiap.dev/docs/setup/expo
- **react-native-iap 17.6.2** (Dec 1), same core, built on Nitro (`react-native-nitro-modules >= 0.36.5` peer). For an Expo app, expo-iap is the natural pick. https://registry.npmjs.org/react-native-iap/latest
- APIs: `initConnection`, `fetchProducts`, `requestPurchase` (iOS `appAccountToken`, Android `obfuscatedAccountIdAndroid` / newer `google` key), `finishTransaction` (Android: within 3 days or auto-refund), `consumePurchaseAndroid`, `getAvailablePurchases`, `restorePurchases`, `getActiveSubscriptions`, `deepLinkToSubscriptions`, `verifyPurchase` (own backend) / `verifyPurchaseWithProvider` (IAPKit). https://openiap.dev/docs/apis , https://hyochan.github.io/expo-iap/api/methods/unified-apis
- Note: Dec 1 release was a security fix in "IAPKit, the MCP server, and iOS verifyPurchase". Active, essentially one lead maintainer (hyochan) plus sponsors.

### Server side (what we would build in `server/`)
- **Apple:** `@apple/app-store-server-library` 3.1.0 (Node 22+): `SignedDataVerifier` (verify JWS transactions and App Store Server Notifications V2 against Apple root certs), `AppStoreServerAPIClient` (transaction history, subscription status, test notification), `ReceiptUtility`. Needs In-App Purchase key (.p8), key id, issuer id, bundle id, app Apple ID for production. 390 stars. https://github.com/apple/app-store-server-library-node , https://registry.npmjs.org/@apple/app-store-server-library/latest
- Link purchase to account with `appAccountToken` (UUID generated by our server per user; same for all purchases of a customer; can be fixed later with Set App Account Token). Known gaps: token sometimes missing in notifications; lost on Apple ID email migration (forum). https://developer.apple.com/documentation/appstoreserverapi/appaccounttoken.md , https://developer.apple.com/forums/thread/792248
- **Google:** `@googleapis/androidpublisher` 42.5.0 (Node >= 22): `purchases.subscriptionsv2.get` for subscriptions, `purchases.products.get` for one-time products, acknowledge/consume. **RTDN** via Cloud Pub/Sub (own GCP project, topic, grant Play's service account Publisher, push subscription to our HTTPS endpoint); RTDN covers subscriptions and voided purchases, **not** one-time purchases (those must be verified on the client-reported token). https://registry.npmjs.org/@googleapis/androidpublisher/latest , https://developer.android.com/google/play/billing/lifecycle/subscriptions , https://codelabs.developers.google.com/maximise-your-play-billing-integration
- We must implement: subscription state machine (trial, active, grace period, account hold, paused, canceled-but-active, expired, refunded/revoked, upgrades/downgrades, price consent), idempotent consumable grants, refund clawback, cross-platform merge, anonymous-guest buyers (device id record, merge on sign-up), restore endpoint, our own dashboard (MRR, trials, conversion, refunds; net of store fees, currency conversion), our own A/B assignment (hash user id into variant, show different product ids, log exposure, compute conversion and revenue after refunds).
- Play Billing deprecation: PBL 7 deadline passed (Aug 31 2026); PBL 8 until Aug 31 2027; PBL 9 until Aug 31 2028. Two-year cycle means a forced client update yearly; libraries track it. https://developer.android.com/google/play/billing/deprecation-faq

### Testing / mockability
- Client: wrap expo-iap in our module, fake it in Jest and web (expo-iap has no web/mock mode documented; Adapty and RC do).
- Server: very testable with node:test (fixtures of signed JWS can be produced with a test key; Apple lib supports Sandbox/Xcode environments; Google API mocked). But real confidence only from sandbox devices: Apple sandbox / StoreKit config, Google license testers + Play Billing Lab.

### Cost, lock-in, effort
- Cost: 0 USD fees; our server + GCP Pub/Sub (free tier). No lock-in beyond the stores.
- Effort: high. Realistically 1.5 to 3 weeks for an agent to reach parity on the money-critical paths, plus ongoing maintenance of store API changes. Highest risk of silent revenue bugs (missed renewals, wrong grace handling, double grants). A/B statistics and dashboard are extra weeks if done properly.

---

## 5. Google Play Billing in an APK installed from GitHub

- **Official:** "Ordinarily, the Google Play Billing Library is blocked for apps that aren't signed and uploaded to Google Play. License testers can bypass this check, meaning you can sideload apps for testing, even for apps using debug builds with debug signatures... The package name must match the app configured for Google Play." https://developer.android.com/google/play/billing/test/setup
- RevenueCat troubleshooting: "Sideloaded apps can't make test purchases" / "Billing unavailable" when "App is sideloaded, not installed via Play Store" (this is the non-license-tester case). https://revenuecat.github.io/codelabs/troubleshooting/google-play/index.html
- So for normal users, billing in the GitHub APK only has a chance if the APK is **signed with the same key Google Play uses to sign the Play build** (and the package is published on Play with active products, and the device has the Play Store). I found **no official confirmation** that production purchases then succeed for a non-Play install; one low-authority source claims Play also checks install origin. Must be tested on a real device with a non-tester account before promising it.
- **Signing decision Max must make before the first Play upload:** Play App Signing either (a) uses a Google-generated app signing key (then download Play's signed universal APK for off-Play distribution) or (b) uses your own key: "Generate the app signing key you want to use for all app stores" and upload it (PEPK). https://support.google.com/googleplay/android-developer/answer/9842756 . Today's GitHub APKs are signed with the `upload` keystore. If Play gets a different app signing key, GitHub and Play installs have different signatures: users cannot switch channels without uninstalling (losing local data unless synced), and GitHub APK billing will fail.
  - Recommended: when creating the Play app, enroll Play App Signing with **the existing release keystore as app signing key** (option b), and create a new separate upload key for `play.yml`. Then GitHub APK and Play build share one signature.
- **App behaviour regardless:** the GitHub build must handle `BILLING_UNAVAILABLE` / RC `PurchaseNotAllowedError` gracefully ("Plus is available in the Play Store version" + link). Degoogled devices without Play Store can never buy via Play. RevenueCat Web Billing (Stripe) could be a later option for the GitHub channel (Play's payment policy governs Play-distributed apps), but that's extra scope and needs care.
- Also: Android developer verification for sideloaded apps started regionally on 2026-09-30 (BR, ID, SG, TH), global rollout 2027. Max will need to register as a verified developer for the GitHub channel. https://android-developers.googleblog.com/2026/03/android-developer-verification-rolling-out-to-all-developers.html , https://www.androidauthority.com/android-sideloading-changes-timeline-3679204/

---

## 6. Comparison summary

| | RevenueCat | Adapty | Qonversion | Superwall | Self-host OSS | expo-iap + DIY |
|---|---|---|---|---|---|---|
| Expo 58 | Yes (v11 for CocoaPods iOS; v12 needs SPM) | Yes, dynamic frameworks on iOS | Unclear | Yes | Via RC SDK | Yes, validated baseline |
| Own account link | appUserID, anon alias on logIn | customer user id | identity | identify | RC-compatible | appAccountToken (UUID) / obfuscatedAccountId, all own code |
| Cross-platform entitlement | Built-in | Built-in | Built-in | Partial | Claimed | Own code |
| Guest buyers then sign-up | Built-in alias | Built-in | Yes | ? | Claimed | Own code |
| Consumables to our ledger | Webhook NON_RENEWING_PURCHASE | Webhook | Webhook | Basic | Webhook | Own verification |
| A/B | Experiments | Yes | Yes | Best | Some | Own |
| Dashboard | Rich | Rich | Good | Good | Basic to good | Own |
| Mock / CI | Test Store, Browser Mode | Mock mode (Expo Go, web) | Weak | ? | - | Own fakes |
| Cost now | 0 until 2.5K USD MTR, then 1% | 0 until 5K, then 1% | 0 until 7K, then 0.8% | infra free, paywalls 1% over 10K | Hosting | 0 |
| Lock-in | Medium, OSS exit exists | Medium | Medium | Medium | Low | None |
| Agent effort | ~1-2 days | ~2 days | ~2-3 days | ~2-3 days + gaps | Days + ops risk | 2-3+ weeks |

Rough cost at our scale: at 2,000 USD MTR RevenueCat costs 0; at 5,000 USD MTR it costs 50 USD/month (Qonversion 0, Adapty 50). That is small compared to the store's 15%.

---

## 7. Recommendation

**Use RevenueCat** (`react-native-purchases` + `react-native-purchases-ui`, pinned to **^11** while Expo SDK 58 builds iOS with CocoaPods; move to 12 once Expo's SPM path is stable), with **our server as the source of truth for coins and mystery boxes** via RevenueCat webhooks. Build the paywall in our own UI (Doop design) from RC Offerings + metadata, so Experiments still work; optionally try RC Paywalls later.

Reasons:
1. It solves exactly the hard parts we need with nearly no code: account linking (`logIn(betterAuthUserId)`), **anonymous guests who buy and sign up later** (required by Apple's optional-registration stance and our local-first PLAN), automatic restore on new devices, cross-platform Plus, grace/hold/refund handling.
2. Free until 2.5K USD MTR, all features (Experiments, webhooks, charts, Customer Center) on the default Pro plan. Our planned 7 vs 14 day trial test and paywall tests run without app releases.
3. Best agent testability: Test Store (no store accounts), Browser Mode for web/Expo Go, simple Jest mocking (11.x), webhook fixtures for node:test.
4. Our monetization research already relies on RC data and concepts (Experiments, Customer Center, win-back), so the docs and the app stay aligned.
5. Exit path: open-source RC-compatible servers (RevenueDot, openpurr) speak the same SDK protocol; if fees or policy ever hurt, we can self-host later without rewriting the app. Not ready for launch today, worth re-checking in 2027.

Why not the others: Adapty is a close second (free to 5K) but needs dynamic frameworks on SDK 58 iOS and is less known to us; Qonversion's Expo story is thin; Superwall is a paywall/experiment tool first, weak on consumables/identity; Apphud gates webhooks behind a paid tier; Purchasely is sales-led; Glassfy is dead. DIY expo-iap is technically sound (SDK 58 validated, PBL 9.1, StoreKit 2) but costs weeks and carries real revenue-bug risk with zero fee savings until we make more than 2.5K USD a month.

**Implementation sketch (for the plan):**
- App: `src/lib/purchases.ts` (configure with RC key per platform; anonymous until signed in; `logIn(userId)` after sign-in/sign-up; `logOut()` on sign-out; `customerInfo` listener sets `plus` in a zustand store; offerings; purchase; restore; manage link). Web/Jest fake behind the same interface. Disable/explain purchases on GitHub builds if billing is unavailable.
- Server: `POST /webhooks/revenuecat` (Authorization header secret + HMAC), table `purchases(event_id unique, transaction_id unique, user_id, product_id, kind, amount, environment, created_at)` and `coin_ledger` / `box_inventory`; grants for coin packs (+20% for Plus), box packs, 150 monthly Plus coins on `RENEWAL`/`INITIAL_PURCHASE`; clawback on `CANCELLATION` of consumables; `GET /me/entitlements` reads stored state, refreshed via RC REST `GET /subscribers/{id}`. Mystery box roll happens on the server (odds table shared in `shared/`). Handle `TRANSFER` and `aliases` (guest purchases before sign-up: store under the RC anonymous id and merge when the alias appears).
- Sandbox events (`environment: SANDBOX`) only granted for allowlisted testers in production.
- RC project settings: restore behavior "Transfer if there are no active subscriptions" (or default), entitlement `plus`, Offerings `default` (yearly + monthly), packages for coins and boxes.

---

## 8. What Max must set up by hand

**App Store Connect**
1. Paid Apps Agreement, tax and banking; EU DSA trader status; App Store Small Business Program (15%).
2. Subscription group "Bunny Sip Plus": `plus_yearly` (29,99 EUR, intro offer: free 7 days) and `plus_monthly` (4,99 EUR); localizations, review screenshot. Later a 14-day-trial variant for the experiment.
3. Consumables: `coins_250`, `coins_700`, `coins_1600`, `box_1`, `box_2`, `box_5` with prices and review notes (odds shown next to the buy button).
4. In-App Purchase key (.p8) + key id + issuer id (Users and Access > Integrations > In-App Purchase), and an App Store Connect API key for RC product import; App-Specific Shared Secret if RC asks.
5. App Store Server Notifications V2 URL (production + sandbox) set to the URL RevenueCat gives.
6. Sandbox tester accounts; enable billing grace period.

**Google Play Console**
1. Create the app; at Play App Signing choose **"use my own key" with the existing release keystore** (so GitHub APKs and Play builds share a signature), then register a new upload key for `play.yml`. Decide this before the first upload; it is hard to change later.
2. Payments profile / merchant account; trader status; 15% service fee tier enrollment.
3. Subscription `plus` with base plans `yearly` (offer: 7-day free trial) and `monthly`; one-time products for coins and boxes. Turn on grace period and account hold.
4. Upload a build with the BILLING permission to a test track first (products can only be created after that).
5. Service account in Google Cloud with Play Console permissions (view financial data, manage orders and subscriptions), JSON key for RevenueCat; enable Google Play Developer API and Pub/Sub; RTDN topic configured through RevenueCat's instructions.
6. License testers (and Play Billing Lab on the test phone).

**RevenueCat**
1. Create project, iOS app (bundle id, .p8 keys, ASSN URL) and Android app (package, service account JSON, RTDN), plus a Test Store app for development.
2. Entitlement `plus`; products imported; Offering `default` with yearly/monthly packages; products for coins/boxes.
3. Restore behavior setting; webhook URL `https://<api>/webhooks/revenuecat` with Authorization header and HMAC secret (stored as Dokploy env vars); a secret REST API key for the server.
4. Put public SDK keys (`goog_...`, `appl_...`, Test Store key for dev only) into CI variables, never ship the Test Store key in release builds.
5. Update privacy policy / Play Data safety / App Privacy (RevenueCat as processor), sign the DPA.
6. One real-device sandbox purchase per platform before release, and one test of the GitHub APK with a non-tester account to see whether Play billing works there.
