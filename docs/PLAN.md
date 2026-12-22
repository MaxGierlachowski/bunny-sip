# Bunny Sip: Product and Implementation Plan

Source of truth for v1 and the v0.2 additions (section 2.4, details in `docs/plan-plus-christmas.md`). Built from `docs/research/01-competitor-analysis.md` (what users love and hate),
`02-ui-guidelines.md` (HIG, Material 3, Wear OS rules) and `03-tooling-and-stack.md` (stack picks).

## 1. Positioning

**"The cute hydration buddy that is fair, kind and everywhere."**
Logging a drink takes one tap on every surface. Everything users complained about being paywalled elsewhere is free:
all drink types, custom cups, editing and backfilling, reminders, dark mode, cloud sync. The bunny is never angry or dying,
it gets sleepy or thirsty at worst. No ads. Tracking stays free forever; Bunny Sip Plus (since v0.2, section 2.4) only adds
cosmetics, comfort and extra rewards on top.

## 2. v1 scope

### 2.1 Phone app (Android first, iOS ready)

1. **Onboarding** (max 4 short steps, skippable after step 1, value first, no account needed)
   1. Hello: bunny waves, user names their bunny (default "Hops").
   2. Goal: units (ml / oz), optional weight and activity level, shows recommended goal, user can adjust with a stepper.
   3. Rhythm: wake and sleep time (used for reminders, pace and the day boundary).
   4. Reminders priming screen with one primary button ("Remind me") and a quiet text link ("Not now"). Only then ask the OS permission.
2. **Today** (tab 1, the heart of the app)
   - Hero scene: the bunny sits next to a big glass whose water level is today's progress. Liquid has a gently moving wave
     surface (Skia). Water level animates with a spring after each log. Bunny mood: sleepy (morning, nothing yet), thirsty
     (behind pace), happy (on pace), celebrating (goal reached). Never angry.
   - Big numbers: drunk / goal, "x ml to go", pace hint ("On track" or "A little behind, a glass would help").
   - **Quick add row**: the 3 favourite cups as big buttons, one tap logs. A 4th "+" button opens the drink sheet.
   - **Drink sheet** (bottom sheet): drink type grid (water, sparkling, tea, coffee, milk, juice, soda, smoothie, soup, sports drink, other)
     with transparent hydration factor, amount via presets (sip 50, glass 250, mug 300, bottle 500) and a stepper/slider,
     optional time (backfill), save.
   - Every log: drop falls into the glass, water rises, bunny hops, light haptic. **Undo** toast for 8 s.
   - Today's timeline list: entries with icon, amount, time. Swipe or long press to delete (with undo) and tap to edit.
   - **Daily goal celebration** once per day: carrot confetti and a bunny jump (max 2 s, tap to skip, success haptic, Reduce Motion: a simple fade and a badge).
3. **History** (tab 2)
   - Week view: bar chart (custom SVG) with goal line, swipe between weeks, tap a day for its details and editing (backfill).
   - Month calendar: days with goal reached show a little carrot.
   - Stats: current and best streak, average per day, goal hit rate, favourite drink.
   - **Forgiving streak**: one free "carrot freeze" is earned per 7 day streak (max 2 stored) and saves a missed day automatically.
4. **Burrow** (tab 3, the collection and motivation layer)
   - Bunny with selectable outfits (scarf, bow, sun hat, headphones, crown, etc.) and a background colour, unlocked by
     milestones (first log, 3/7/14/30/100 day streak, 10/50/100 goals reached). All free.
   - Achievement list with progress. Milestones never cost real money (mystery boxes came with Plus in v0.2, section 2.4).
   - **Weekly trail** (on Today, under the day view, fading in): a winding path six daily goals long. Each day adds at most
     one daily goal, so one missed day can be made up. Coins every half goal (5, 10 at whole goals), fun fact signs about
     the total drunk, and a chest at the end with an epic outfit (unicorn horn, wizard hat, space helmet, fairy wings, in
     that order; 50 bonus coins after that). Coins buy shop outfits, fur colours, companions, weather and scenes in the Burrow.
   - Perks: a companion that stays with the bunny (butterfly, chick, bumblebee, bluebird), animated weather on Today
     (sunshine, blossoms, rain, snowfall) and the painted scene behind the bunny (meadow free; beach, forest, winterland,
     starry night). Priced so the whole shop takes about a year of perfect weeks (130 coins each), at least half a year for
     a good part of it (a test in `shared/rewards.test.ts` keeps it that way).
   - Coins are never stored: they are derived from the history (`shared/rewards.ts`), so devices always agree.
     Purchases are `Settings.wardrobe` and sync with the settings; the worn perks are `outfit`, `fur`, `companion`,
     `weather` and `scene`.
5. **Settings** (tab 4)
   - Daily goal, units, cups (edit favourite cups: name, size, drink type), day starts at (default 04:00 so night owls log into "today").
   - Reminders: on/off, active window, interval (60, 90, 120, 180 min), smart behaviour (skip right after a log, stop after the goal).
   - Account and sync: sign up / sign in / sign out, last synced time, "Sync now".
   - Connect watch: enter the code shown on the watch.
   - App update card (self updates from GitHub releases, Burrow Cinema style), export CSV, about and licences.
   - Appearance follows the system (HIG: no in-app dark mode toggle).
6. **Reminders** (local notifications, expo-notifications)
   - Scheduled inside the active window at the chosen interval, rescheduled after every log so none fires right after drinking,
     none after the goal is reached. Max 6 per day. Friendly rotating bunny copy. Android channel "Sip reminders".
   - Notification action button "Log 250 ml" (category action), logs without opening the app where supported.
7. **Account and sync**
   - Local first: the app is fully usable offline without an account. Data lives on the device.
   - Optional account (email + password). On sign up all local data is uploaded, nothing is lost.
   - Sync is pull/push with a server cursor, last write wins per entry by `updatedAt`, deletions are tombstones.
     Runs on app start, on foreground, after a log (debounced) and on "Sync now".
8. **Friends** (signed in only)
   - Find others by their exact e-mail address (no prefix search, rate limited) and connect by request; both sides must agree.
   - Friends tab: requests, a ranking for today and for the week, friend cards with bunny, name, coins and streak.
     A friend's sheet: send coins (from the own balance), nudge ("time for a sip", at most once an hour), remove.
   - Today screen: a small "friends today" row with each friend's bunny and today's progress.
   - Friends see a status the phone computes and sends with every sync (`FriendStatus`: today's ml and goal, the week's path,
     streak, coins). Never entries, never e-mail addresses.
   - Coins stay derived from the history; gifts are a server ledger and the sync answer carries the totals, so
     balance = earned - spent + received - sent.
   - Push via Firebase Cloud Messaging (Android channel "friends"): requests, accepted, gifts and nudges right away;
     a friend's drink at most once per friend every two hours; a friend's daily goal once a day. Drinks and goals can be
     turned off in Settings (`friendAlerts`).

### 2.2 Wear OS app (`wear/`, standalone Kotlin + Compose for Wear OS)

- Main screen: circular progress drawn as a filling glass (not Activity ring look-alike), drunk / goal, bunny face.
- One tap logs the default cup. Rotary input (crown / bezel) changes the amount in 50 ml steps with haptic ticks, tap to confirm.
- Tile: progress and a "+250 ml" button. Complication: "ranged value" with progress.
- Sign in with a device code: the watch shows a short code, the user confirms it in the phone app (Settings, Connect watch).
  The watch then syncs directly with the backend through the same sync API.
- Built and unit tested in Linux CI. Released as its own APK next to the phone APK.

### 2.5 v0.3: Support chat, feedback and store ratings

- **Support chat** (Settings, Hilfe und Feedback, "Schreib uns"): own chat screen in the Bunny Sip design. The server proxies the shared self-hosted Chatwoot (https://support.hosting.home.mxgi.io, Bunny Sip API inbox with identity validation). The app only knows a random device id; agents answer in Chatwoot, the account webhook turns replies into a push on the "support" channel and a tap opens the chat. The chat reloads every 6 s while open.
- **Feedback** sheet (Idee, Problem, Lob, optional e-mail): lands in the same conversation, prefixed with kind and app version.
- **Store ratings**: only the stores' own dialogs (`expo-store-review`), no own rating UI or filter (Apple 5.6.1, Google In-App Review rules). Asked after the goal celebration or a finished weekly trail, from the 3rd active day and 5 drinks on, at most once a session, once in 30 days and three times a year (`shared/review.ts`). "Bunny Sip bewerten" in Settings opens the Play Store page.

### 2.6 v0.3: Product analytics

Shared OpenPanel for all apps (https://analytics.hosting.home.mxgi.io, project "Bunny Sip"), opt-in in the app, funnels for onboarding, paywall, trial and shop. Events, dashboards and
setup: `docs/analytics.md`.

### 2.3 Later (not in v1, the architecture leaves room)

Apple Watch (SwiftUI via `@bacons/apple-targets`, needs a macOS runner), iOS home screen widgets (Android has them since v0.2),
Health Connect / HealthKit write, weather and workout adaptive goals, family burrows, more bunny friends,
friend challenges and push on iOS (APNs) and the watch.

### 2.4 v0.2: Plus, colour themes, Christmas and widgets

Plan, success criteria and the store setup: `docs/plan-plus-christmas.md`. Research: `docs/research/04` to `07`.

- **Bunny Sip Plus** (yearly with a 7 day trial, monthly) through RevenueCat with our own paywall. Legendary outfits
  (buyable with coins only for subscribers), drink buddies (cat, llama, Shiba Inu) instead of the bunny, emotes, the
  bonus trail (the 7th daily goal with five stations and a free mystery box), monthly challenges with a legendary prize,
  150 coins a month and 20 % more coins in packs, the quick add widget. Cancelling keeps everything already owned.
- **Coin packs and mystery boxes** (1, 2 or 5) for real money. The server rolls every box, published odds, no doubles,
  no paid boxes in Belgium. Purchases are linked to the account (RevenueCat app user id = account id) and restored on
  sign in; the GitHub APK shows a note instead, buying needs the Play or App Store build.
- **Colour themes** for everyone: Erdbeere, Lavendel, Salbei, Pfirsich, each light and dark.
- **Christmas look** from 1 December to 6 January on Today and the Burrow (carrot fairy lights, snow, berry red, advent
  card), switchable in Settings, plus a Christmas collection (Santa hat, antlers, Heiligabend scene).
- **Android home screen widgets**: a free small widget with today's progress and the Plus quick add widget.

## 3. Design system

Rules from `02-ui-guidelines.md` apply. Highlights:

- **Touch targets** ≥ 48 dp (Android) / 44 pt (iOS). Quick add buttons are larger (≥ 72 dp).
- **Typography**: Nunito (body, rounded and very readable) and Fredoka (display numbers and titles) via `@expo-google-fonts`.
  Respect the system font scale up to 200 %, layouts must wrap rather than clip.
- **Colours** (light / dark):

  | Token | Light | Dark | Use |
  | --- | --- | --- | --- |
  | background | `#FFF8F1` cream | `#17141F` night burrow | screens |
  | card | `#FFFFFF` | `#221E2C` | cards, sheets |
  | foreground | `#3B2F3A` ink | `#F6EEF2` | text |
  | muted | `#8C7B86` | `#A89BA6` | secondary text |
  | primary | `#FF8FB1` bunny pink | `#FF9DBB` | primary buttons, bunny accents |
  | water | `#5AB4F5` | `#6EC1FF` | liquid, progress |
  | waterDeep | `#2E86DE` | `#3F95E8` | liquid depth, chart bars |
  | carrot | `#FF9F43` | `#FFB066` | streaks, rewards |
  | mint | `#5CC98F` | `#6FDCA1` | success, goal reached |
  | border | `#F1E4DA` | `#332C3F` | hairlines |

  Text on colour must reach 4.5:1 (use ink text on pink buttons). Colour is never the only signal.
- **Shape**: cards radius 24, buttons 18, chips 14, sheets 28 top corners. Soft shadows in light mode only.
- **Spacing**: 4 pt grid, screen padding 20, card padding 16 to 20, section gap 24.
- **Motion**: Reanimated 4. Springs (damping ~14, stiffness ~170) for water level, bunny hop and buttons (press scale 0.96).
  UI transitions 200 to 300 ms. Idle bunny loop: blink every 3 to 6 s, ear twitch, gentle breathing.
  **Reduce Motion**: no loops, no confetti, fades only.
- **Haptics** (`expo-haptics`): light impact on log, selection on stepper ticks, success notification on goal reached, never on scroll.
- **Components**: uniwind (Tailwind for React Native) with react-native-reusables components in `app/src/components/ui`
  (button, card, text, input, switch, dialog, tabs, progress, separator, toggle group), the same approach as Burrow Cinema.
  Bottom sheet via `@gorhom/bottom-sheet` or the reusables sheet. Icons: `lucide-react-native`. Toasts: `sonner-native`.
- **Mascot and world**: original painted art made with OpenAI's image API (`tools/art`, see its scripts): one master
  bunny, mood faces as masked edits pasted back onto the master so every layer lines up, fur colours recoloured in code,
  outfits as overlays cut from edits that dress the master bunny (only the changed pixels), so they fit exactly. Shipped as WebP (about 2 MB) and stacked with `expo-image`,
  animated with Reanimated (breathing, sway, blinks, hops, mood extras). Companions, weather particles and scenes come
  from the same pipeline. The Wear app shows the same painted bunny (fur, mood, outfit from the synced settings) as
  small drawables, generated by the same build script. App and watch icons plus the splash bunny come from it too.
- **Liquid**: `@shopify/react-native-skia` path with two sine waves clipped to the glass shape, animated on the UI thread.
- **Copy**: short, warm, never guilt. German and English (i18n ready, German first as the user's language, English fallback).

## 4. Architecture

```
app/                     Expo SDK 58, Expo Router, React Compiler on
  src/app/               routes only
    _layout.tsx          fonts, providers, theme, update check, sync bootstrap
    onboarding/          steps 1..4
    (tabs)/              index (Today), history, burrow, settings
    drink.tsx            drink sheet (formSheet / modal)
    account.tsx, connect-watch.tsx, entry/[id].tsx
  src/components/ui/     react-native-reusables components
  src/components/bunny/  Bunny (painted layers), Companion, Weather, Backdrop, Glass (Skia liquid), Confetti; art.ts is generated
  src/features/          today, history, burrow, settings, onboarding, reminders, sync (components + hooks per feature)
  src/store/             zustand store: entries, settings, cups, unlocks; persisted (expo-sqlite kv-store native, localStorage web)
  src/lib/               api client, auth client, haptics, notifications, appUpdate, i18n
shared/                  pure TypeScript domain, used by app and server (contract in shared/types.ts)
  types.ts               DrinkEntry, Settings, Cup, sync protocol
  drinks.ts              drink catalog with hydration factors
  units.ts               ml <-> oz, formatting
  goal.ts                recommended goal
  day.ts                 day boundary bucketing (custom day start)
  stats.ts               totals per day, pace, streaks with freezes, achievements
  sync.ts                merge rules (last write wins, tombstones)
server/                  Hono on Node 24, Better Auth, node:sqlite
  src/auth.ts            Better Auth: email+password, bearer, expo, device authorization
  src/sync.ts            GET /api/sync?since=cursor, POST /api/sync
  src/app.ts             routes, CORS, rate limits
wear/                    Wear OS app (Gradle, Kotlin, Compose for Wear OS, Tiles)
```

### 4.1 Data model (integers in ml, ISO timestamps in UTC)

- `DrinkEntry { id (uuid v7), drink (DrinkId), amountMl, loggedAt, updatedAt, deletedAt? }`
- `Settings` (one row per user, synced as a whole with `updatedAt`): goal, units, day start, wake/sleep, reminders, bunny name, outfit, fur colour, companion, weather, scene, bought items (wardrobe), favourite cups.
- Effective water = `amountMl * hydrationFactor` of the drink. Factors follow the Beverage Hydration Index (Maughan 2016):
  water, sparkling, tea, coffee, soda, juice 1.0; milk 1.2; sports drink 1.1; smoothie 0.9; soup 0.9; other 1.0. Shown openly in the drink sheet.

### 4.2 Sync protocol

- `POST /api/sync` body `{ cursor, entries: DrinkEntry[], settings?: Settings }`, answer `{ cursor, entries, settings }`:
  the server stores pushed rows where `updatedAt` is newer than its copy, then returns every row changed since `cursor`
  (a monotonically increasing server version), including tombstones. One round trip, idempotent, safe to retry.
- Auth via `Authorization: Bearer <token>` (Better Auth bearer plugin). Phone stores the token in `expo-secure-store`.
- Watch pairing via Better Auth device authorization (RFC 8628): watch requests a code, phone approves it while signed in.
- The phone adds `status` (FriendStatus) to every sync request; the answer adds `gifts` (coins received and sent).
  Friends endpoints live under `/api/friends`, push tokens under `/api/push/token` (server/README.md).

### 4.3 Deployment (Dokploy)

`docker-compose.yml` at the repo root: one service, volume `bunny-data` for SQLite, health check `/api/health`.
Env: `PUBLIC_URL`, `BETTER_AUTH_SECRET`, `FIREBASE_SERVICE_ACCOUNT` (service account JSON for push; push is off without it), `REVENUECAT_WEBHOOK_SECRET` (purchases are off without it) and optionally `REVENUECAT_API_KEY` (refreshes Plus from RevenueCat when a webhook was missed). Store builds also need the public RevenueCat keys `EXPO_PUBLIC_RC_ANDROID_KEY` and `EXPO_PUBLIC_RC_IOS_KEY`. The app reads the API URL from `EXPO_PUBLIC_API_URL` (set in CI from the repository variable `API_URL`). Without the variable, CI uses the official server `https://bunny-sip.hosting.home.mxgi.io`. Store builds (iOS, and Android with `EXPO_PUBLIC_STORE=play`) are fixed to that server because purchases are credited there; only the GitHub APK and dev builds let you change the address in the account screen, so they work with any Dokploy deployment. Without a server the app works fully offline.

## 5. Quality gates

| Layer | How | Where |
| --- | --- | --- |
| shared | node:test unit tests, exhaustive for day boundary, streaks, freezes, merge | `server: npm test` |
| server | node:test integration: sign up, sign in, bearer, sync push/pull/conflict/tombstone, device code flow, rate limit | `server: npm test` |
| app | jest-expo + React Native Testing Library: store, quick add, undo, drink sheet, onboarding, settings | `app: npm test` |
| E2E | Playwright against `expo export -p web` + real server: onboarding, log, undo, history, sign up, sync between two browser contexts (phone + "second device"); screenshots light and dark at 393x852 | `app: npm run e2e` |
| Android | release APK build, `aapt dump badging` check, size report | `android.yml` |
| Wear OS | `./gradlew :wear:assembleRelease test` | `wear.yml` |
| Security | review of auth, token storage, input validation (zod), CORS, rate limits | review agent |

Definition of done: all of the above green, screenshots reviewed against this plan and the HIG rules, APK built.

## 6. Work packages

Phase 1 runs in parallel, phase 2 builds on it, phase 3 verifies.

1. **Shared domain** (`shared/`): implement the contract in `shared/types.ts` with tests.
2. **Server** (`server/`, `Dockerfile`, `docker-compose.yml`): Better Auth, sync, device codes, tests.
3. **Design system and bunny** (`app/src/components`, theme, fonts): uniwind, reusables, Bunny SVG, Skia glass, confetti, a hidden `/dev/gallery` screen for screenshots.
4. **Wear OS** (`wear/`, `.github/workflows/wear.yml`).
5. **App features** (phase 2): store, all screens, reminders, sync client, auth, onboarding, i18n.
6. **QA** (phase 3): Playwright E2E with screenshots, review against HIG and this plan, security review, fixes, final APK.
