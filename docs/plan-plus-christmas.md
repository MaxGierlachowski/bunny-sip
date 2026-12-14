# Plan: Bunny Sip Plus, colour themes, Christmas look and widgets

Source of truth for the look: Doop canvas "Bunny Sip" (pages Plus and Weihnachten, guideline `bunny-sip-system`).
Concept and rules: `docs/research/04-monetization.md`. Technical research: `05-purchases-frameworks.md`,
`06-store-apis.md`, `07-widgets-theming.md`.

## 1. Decisions

**Purchases: RevenueCat** (`react-native-purchases` 11.1.1, pinned to 11.x because 12.x drops CocoaPods).
- Own paywall UI from RevenueCat Offerings, so Experiments (A/B tests) and the dashboard work without RevenueCat's paywall builder.
- Entitlement `plus`. Products: `plus:yearly` (7 day trial) and `plus:monthly` on Play (one subscription `plus`, two base plans), `plus_yearly` and `plus_monthly` on iOS; consumables `coins_250`, `coins_700`, `coins_1600`, `box_1`, `box_2`, `box_5` (shared/shop.ts `PRODUCTS`).
- App user id: our Better Auth user id via `Purchases.logIn` when signed in to the official server, anonymous otherwise. Plus works without an account (the store restores it); coins and boxes need an account, because the server keeps them.
- RevenueCat sends webhooks to our server (`POST /api/store/revenuecat`, Authorization header secret). The server keeps Plus status, bought coins, monthly Plus coins and boxes, and rolls every box (shared/shop.ts `rollBox`).
- Why not open source: RevenueDot and openpurr exist but are months old with a handful of users. Both speak the RevenueCat SDK protocol, so moving to a self-hosted one later needs no app rewrite. Native StoreKit 2 and Play Billing directly would cost weeks for the subscription lifecycle, a dashboard and A/B tests, with no fee saved below 2.500 USD revenue a month.
- GitHub APK: Play Billing only works for apps installed from Play. Purchases are offered on iOS, in the Play build (`EXPO_PUBLIC_STORE=play`) and in test builds with a RevenueCat Test Store key (`EXPO_PUBLIC_RC_TEST_KEY`). The GitHub build shows Plus with a note that it is bought through Google Play.
- Web (tests only): a fake purchases adapter, so the web e2e can walk the whole paywall.

**Colour themes:** keep uniwind's `light` and `dark` and swap the colour variables at runtime with `Uniwind.updateCSSVariables`, plus the same palettes in `src/theme/colors.ts` for SVG, Skia and native tabs. Custom uniwind themes would break system light/dark and `dark:` classes. Theme is a synced setting (`Settings.colorTheme`).

**Christmas:** 1 December to 6 January (`shared/season.ts`), on unless turned off in Settings (`Settings.christmasLook`). The look is the `weihnachten` palette over the user's theme on Heute and Hasenbau, snowfall, carrot fairy lights, snow caps, an advent banner and a Weihnachtskollektion (santa hat and antlers for 200 coins, the Heiligabend scene for 350, only in season, kept for good).

**Widgets:** `react-native-android-widget` 0.26.1, Android only for now (iOS needs a native target, later). Small widget free, medium widget with three quick add cups for Plus; a free user's medium widget shows a locked preview that opens `bunnysip://plus?placement=widget`.

## 2. Already done (foundation, before the parallel streams)

- Art in `app/assets/art` and `components/bunny/art.ts`: santa hat, antlers, four legendary outfits, christmas scene, buddies (cat, llama, shiba), emotes (wink, love, wave per fur), shop items (mystery box, three coin piles). `shapes.ts` lists them.
- `shared/types.ts`: Settings `colorTheme`, `christmasLook`, `buddy`, `bonus`, `challenges`; `StoreState`, `PlusStatus`, `Rarity`, `BoxResult`; `SyncResponse.store`.
- `shared/rewards.ts`: `LEGENDARY_OUTFITS`, `CHRISTMAS_OUTFITS`, `BUDDY_IDS`, `EMOTE_IDS`, `BONUS_STATIONS`, `bonusCoinsFor`, `weekPath().bonus`, `rarityOf`, `inShop`, `canBuy(..., {plus, dayKey, won})`, `rewards(..., store)` with `won`. Legendary items (600 to 900, Plus only) and Christmas items in `SHOP`.
- `shared/challenges.ts`: three monthly challenges, rewards (legendary item, box, 100 coins), progress from the history.
- `shared/shop.ts`: products, odds, box pool, `rollBox`, `boxSources`, `closedBoxes`, `packCoins`, `paidBoxesAllowed`.
- `shared/season.ts`: `isChristmas`, `christmasLook`, `daysToChristmasEve`.
- Server `settingsSchema` accepts the new settings fields.
- App store: `store` (server StoreState) from sync, `setStore`, `buy(id, {plus, dayKey})`, `useWallet` with store.
- `app/src/features/plus/state.ts`: `usePlus()`, `isPlusActive()`, `openPlus(placement, item?)`, `usePlusStore` (device cache).
- Packages installed: `react-native-purchases` 11.1.1, `react-native-android-widget` 0.26.1.

## 3. Streams

Each stream runs in its own git worktree and commits there; they merge in the order A, B, C, D, E. Files outside a stream's list may only get small additive edits (an import plus one line), noted in the commit message. `shared/` is frozen: a stream that needs a change there describes it in its report instead.

### A. Server store (server only)
Files: `server/src/store.ts` (new), `server/src/db.ts` (append tables), `server/src/app.ts` (register routes), `server/src/sync.ts` (`store` in the answer, `deleteUserData`), `server/src/friends.ts` (store coins in gift balance), `server/test/store.test.ts` (new), `server/.env.example` or README env section.
- Tables: `store_events` (RevenueCat event id unique, raw json), `plus_status` (user, active, until, plan, trial, updated), `store_purchases` (transaction id unique, user, product, coins, boxes, sandbox flag), `plus_coins` (user, month unique), `box_opens` (user, source unique, item, rarity, coins).
- `POST /api/store/revenuecat`: checks `Authorization` against `REVENUECAT_WEBHOOK_SECRET`, idempotent per event id. Subscription events update `plus_status` (INITIAL_PURCHASE, RENEWAL, PRODUCT_CHANGE, UNCANCELLATION, CANCELLATION keeps active until expiry, EXPIRATION, BILLING_ISSUE keeps grace). `NON_RENEWING_PURCHASE` credits coins (`packCoins` with Plus bonus) or boxes once per transaction id. `TRANSFER` moves Plus status. Unknown app user ids (anonymous) are stored and ignored. Sandbox purchases are accepted and flagged.
- Monthly Plus coins: 150 once per calendar month while Plus is active, granted lazily on sync and on webhooks.
- `GET /api/store`: the user's `StoreState`. Sync answers carry `store` too.
- `POST /api/shop/box` `{ source, owned }`: source must be closed for this user (`boxSources` over the user's synced settings and bought boxes, minus `box_opens`); rolls with `rollBox(owned + won items, plusActive)`, stores the result, returns `BoxResult`. Bonus and challenge sources need Plus active. Rate limited.
- Optional `REVENUECAT_API_KEY`: when set, the server refreshes a user's Plus status from RevenueCat's REST API (`GET /v1/subscribers/{id}`) after a webhook, instead of trusting event order.
- `deleteUserData` removes the new rows.

### B. Purchases client, paywall, shop, settings (app)
Files: `app/src/lib/purchases.ts`, `purchases.web.ts` (fake), `app/src/features/plus/*` (except `state.ts`, which it may extend), routes `app/src/app/plus.tsx` (paywall and Plus sheet), `app/src/app/shop.tsx`, `app/src/app/box.tsx` (reveal), Settings sections `PlusSection.tsx` (+ one line in `SettingsScreen.tsx`), onboarding step "Dein Plan" (`features/onboarding`), `app.json` plugin config for purchases if needed, `src/lib/api.ts` additions (store endpoints), jest mocks.
- `purchases.ts`: configure with the platform key (`EXPO_PUBLIC_RC_IOS_KEY`, `EXPO_PUBLIC_RC_ANDROID_KEY`, `EXPO_PUBLIC_RC_TEST_KEY`), `available()` false in the GitHub build without a test key, `logIn`/`logOut` with the auth session (official server only), customer info listener updating `usePlusStore`, `offerings()`, `buy(package)`, `restore()`, `manageUrl()`. Never calls restore on start.
- Paywall (Doop frames Paywall 1 Vorteile, Paywall 2 Testwoche): two steps, close X from the start, yearly preselected, billed price biggest, trial timeline, legal line, Wiederherstellen, Nutzungsbedingungen, Datenschutz.
- Plus sheet (frame Plus Sheet · Legendär angetippt) when `openPlus` gets an item.
- Onboarding "Dein Plan" step at the end, shows the paywall once; skippable.
- Shop (frame Shop · Münzen und Mystery Boxen): coin packs, boxes with odds next to the buy button, restore; boxes hidden in Belgium (`expo-localization` region); needs an account on the official server, otherwise a sign in card.
- Box reveal (frame Mystery Box · Enthüllung): opens a closed box through the server, shows the item with its rarity.
- Settings (frame Einstellungen · Plus): Plus row with status, manage subscription, restore, "Plus ansehen" for free users; link to the shop.
- Weekly soft upsell card after a completed week (at most once a week, never for subscribers), using `useTrailMoments`.

### C. Plus content (app)
Files: `features/burrow/*` (legendary tiles, buddies section, Weihnachtskollektion section for stream D to fill), `features/today/week-path.tsx`, `path-geometry.ts` (bonus section, BoxStation), `features/challenges/*` and route `app/src/app/challenges.tsx`, `components/bunny/Bunny.tsx`, `BunnyThumb`, emote picker (`features/today/emote-picker.tsx`), `features/burrow/outfits.ts` (names and statuses).
- Legendary rarity in amber gold (frames Hasenbau · Plus and Free): Plus users buy with coins, free users see them locked with PLUS badge; tapping opens the Plus sheet.
- Buddies: section in Hasenbau, Plus only; `Settings.buddy`; the buddy replaces the bunny on Heute, in the burrow and on the path; back to the bunny when Plus ends.
- Emotes: tap the bunny on Heute, an EmotePicker bubble (frame Heute · Plus · Emotes), the bunny shows the emote art for 2.5 s with a hop; free users get the hop and the Plus sheet on the picker.
- Bonus path (frames Heute · Free · Bonuspfad gesperrt and Heute · Plus · Bonuspfad): below the chest, five stations, BoxStation at the end; walking records `Settings.bonus[weekKey]` while Plus is active; free users see it locked with an UpsellCard gate.
- Challenges screen (frame Challenges · Plus): three cards with progress, claim button when done (adds the key to `Settings.challenges`), entry point from Heute or Hasenbau.

### D. Colour themes and Christmas look (app)
Files: `app/src/theme/*`, `app/src/global.css` (only if needed), `app/src/app/_layout.tsx`, `features/settings/ThemeSection.tsx` (+ one line in `SettingsScreen.tsx`), `features/christmas/*` (FairyLights, SnowCap, AdventBanner, hooks), small edits in `features/today/today-screen.tsx` and `hero-backdrop.tsx`, the Weihnachtskollektion section in `burrow-screen.tsx`.
- Four themes light and dark exactly as the Doop tokens (guideline section Farbthemen), applied at start and on change, also in `useThemeColors`.
- Theme picker (frame Einstellungen · Farbthema (Free)) with four swatches, selected state, instant switch.
- Christmas in season: `weihnachten` palette on Heute and Hasenbau, snowfall overlay in the first screen height, FairyLights under the status bar, SnowCap on the progress card, AdventBanner with countdown (frame Heute · Weihnachten), the christmas scene as backdrop unless the user picked another scene, Weihnachtskollektion in Hasenbau (frame Hasenbau · Weihnachten). A switch "Weihnachtslook" in Settings. Reduced motion stops the animations.

### E. Widgets (Android)
Files: `app/src/widgets/*` (new), `app/index.ts` (register the task handler), `app.json` plugin config, a widget preview image under `app/assets/widgets/`.
- Small widget: today's ml of goal, progress bar, bunny head; free.
- Medium widget: the same plus three quick add cups from `Settings.cups`; logs headless through the app store and requests a sync; locked preview for free users opening `bunnysip://plus?placement=widget`. The handler checks `isPlusActive()` again before logging.
- Widgets refresh when entries or Plus change (`requestWidgetUpdate`) and every 30 minutes.
- Colours follow the theme palette; the widget looks like the Doop frames Homescreen · Widgets (Plus) and (Free).

## 4. Success criteria

Every stream:
- `npm run lint && npm run typecheck && npm test` in `app/`, `npm run typecheck && npm test` in `server/` pass.
- No change in `app/android` or `app/ios`; no secrets in the repo; code short and readable, matching the style around it.
- German and English strings for every new text (the app is bilingual, see `src/lib/lang.ts`).

A. Server store
1. Tests cover: webhook auth rejected without the secret; a duplicate event id changes nothing; coin pack credits once per transaction, with +20 % while Plus is active; box pack adds bought boxes; subscription start, renewal, cancellation (active until expiry), expiration and billing issue; monthly Plus coins once per month; a box opens only once per source and never returns an owned item; bonus and challenge sources need Plus; sync answer carries `store`; account deletion removes store rows.
2. `GET /api/store` and the sync answer match the `StoreState` type.

B. Purchases client
1. Jest: paywall shows both plans with yearly preselected and the billed price as the biggest number, the trial timeline, restore, terms and privacy links; close works on step 1; GitHub build without key shows the Play note instead of a buy button; a fake purchase sets Plus and closes the paywall; shop shows odds next to every box button and hides boxes for region BE; signed out shop shows the sign in card.
2. Web e2e (fake adapter): onboarding reaches "Dein Plan" and the paywall, skip works; Settings shows the Plus row; a fake yearly purchase turns Plus on and the Plus row shows the status.
3. Screenshots of paywall steps, Plus sheet, shop, box reveal and Plus settings side by side with the Doop frames: same structure, texts and order.

C. Plus content
1. Jest: legendary tiles locked for free users and buyable with coins for Plus; tapping a locked legendary opens the Plus sheet with that item; buddy section locked for free users, choosing a buddy swaps the bunny on Heute; emote picker opens on tap for Plus, free users get the Plus sheet; bonus path locked for free users, walking with Plus records `bonus`; challenges list shows progress and a claim adds the key once; coins of claimed challenges show in the balance.
2. Screenshots of Hasenbau (Free and Plus), Heute bonus path (Free and Plus), emotes and challenges match the Doop frames.

D. Themes and Christmas
1. Jest: picking a theme stores `colorTheme` and changes the CSS variables and `useThemeColors`; dark mode still follows the system; Christmas components render only in season (fixed dates 2026-12-14 and 2027-02-01) and not when the switch is off; reduced motion renders no animation loop.
2. Screenshots: Heute in all four themes light and dark, theme picker, Heute and Hasenbau in the Christmas look, compared with the Doop frames.

E. Widgets
1. Jest: widget data (ml, goal, percent, cups) from a seeded store; the click handler logs a drink for Plus and does nothing for free users; the locked widget links to the paywall.
2. `npx expo prebuild --platform android --no-install` in a temp copy succeeds and the generated manifest contains both widget receivers (the copy is deleted afterwards, never committed).

## 5. Validation

After each stream a separate validation agent, which did not write the code, checks the stream against section 4: runs the checks, reads the diff for clean code and rule breaks, renders the web build with Playwright (fixed clock, de-DE, light and dark) and compares screenshots with the Doop frames. It reports pass or fail per criterion with evidence; failures go back to an implementation agent.

At the end: one full pass over the whole app (all checks, `npm run e2e` and `npm run e2e:screens` against a local server, a manual walk through every screen in the web build in both themes and the Christmas look), then release preparation.

## 6. Release

- `app.json` version 0.2.0. Android `versionCode` comes from the release tag.
- `docs/PLAN.md` gets a section for Plus, themes, Christmas and widgets (v1 said no paywall).
- Release notes in German and English.
- Privacy policy and Play Data safety: purchases through RevenueCat.
- The numeric release tag is only pushed after Max or Diana say so.

## 7. Manual setup (Max)

- RevenueCat: project with the Play app, the App Store app and the Test Store; entitlement `plus`; products as in section 1; offering `default` with `$rc_annual` and `$rc_monthly`, and an offering `boxes_coins` (or products fetched by id); webhook to `https://<server>/api/store/revenuecat` with an Authorization value; public SDK keys into the build env (`EXPO_PUBLIC_RC_ANDROID_KEY`, `EXPO_PUBLIC_RC_IOS_KEY`, `EXPO_PUBLIC_RC_TEST_KEY` for test builds); for the Play workflow the Android key as the GitHub Actions variable `RC_ANDROID_KEY`, the webhook secret and optionally the secret API key into the server env on Dokploy.
- Google Play: Play App Signing with the existing release key, the subscription `plus` with base plans `yearly` (7 day free trial offer) and `monthly`, the six one time products, a service account for RevenueCat, real time notifications (all notification types) to RevenueCat's topic, license testers.
- App Store Connect: Paid Apps Agreement, subscription group with `plus_yearly` (7 day trial) and `plus_monthly`, the six consumables, In-App Purchase key for RevenueCat, server notifications URL from RevenueCat, sandbox testers.
