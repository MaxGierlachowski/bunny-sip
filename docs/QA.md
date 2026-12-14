# Bunny Sip – QA report

Status as of 2026-12-07. Legend: ✅ done and checked · ⚠️ known limitation, accepted · ❌ open.

## 1. Release gates

Every command was run from the repository root unless noted. Node 24 (`/opt/node24/bin`) is used.

| Gate | Command | Result |
| --- | --- | --- |
| Lint | `cd app && npm run lint` | ✅ exit 0, no warnings |
| Types (app) | `cd app && npm run typecheck` | ✅ exit 0 |
| Unit tests (app) | `cd app && npm test` | ✅ 11 suites, 63 tests passed |
| Server + shared tests | `cd server && PATH=/opt/node24/bin:$PATH npm test` | ✅ 137 tests passed |
| Types (server) | `cd server && PATH=/opt/node24/bin:$PATH npm run typecheck` | ✅ exit 0 |
| Android bundle | `cd app && npx expo export -p android` | ✅ exit 0 |
| Sync E2E (API) | `cd app && node e2e/sync.mjs` | ✅ 9 of 9 checks passed |
| UI E2E (web) | `cd app && npm run e2e:build && NODE_PATH=$(npm root -g) npm run e2e` | ✅ 15 of 15 flows passed, exit 0 |
| Screenshots | `cd app && NODE_PATH=$(npm root -g) npm run e2e:screens` | ✅ 14 screenshots refreshed in `docs/screenshots/` and checked by eye (light and dark) |

To run the E2E suites, start the API first: `cd server && DATA_DIR=/tmp/bunny-e2e PORT=8787 node src/index.ts`.
`e2e:build` bakes `API_URL` (default `http://127.0.0.1:8787`) into the web build. `flows.mjs` checks this and the API health before it starts.

Note on rate limits: better-auth allows 5 watch code lookups (`GET /api/auth/device`) per IP every 10 minutes. `sync.mjs` uses 2 and `flows.mjs` uses 1, so running both twice within 10 minutes against the same server gives a 429. In that case, use a fresh `DATA_DIR` (the limiter is stored in the database) or wait.

## 2. E2E flows (`app/e2e/flows.mjs`)

The suite uses Playwright with Chromium, a 393 × 852 phone viewport and the English locale. A flow fails on any console error or warning. Screenshots of failures go to `/tmp/bunny-sip-e2e`.

| # | Flow | Result | Time |
| --- | --- | --- | --- |
| 1 | Onboarding lands on Today with name and goal | ✅ | 2.6 s |
| 2 | Quick add logs a drink, undo removes it | ✅ | 0.5 s |
| 3 | Drink sheet logs tea with the chosen amount | ✅ | 1.0 s |
| 4 | Edit an amount, delete in the UI, undo | ✅ | 10.5 s (see note) |
| 5 | Goal reached: celebration once, short, and none with Reduce Motion | ✅ | 7.1 s |
| 6 | History shows the day and the stats | ✅ | 1.7 s |
| 7 | Burrow: an unlocked outfit can be picked, a locked one cannot | ✅ | 1.0 s |
| 8 | Settings: oz shows on Today, change the goal | ✅ | 1.5 s |
| 9 | Account: sign up, sync to a second device, a delete syncs back as a tombstone | ✅ | 15.5 s |
| 10 | A fresh device that signs in keeps the account's settings | ✅ | 3.9 s |
| 11 | Connect a watch with a device code; the watch token syncs | ✅ | 1.0 s |
| 12 | Reload keeps everything (local first) | ✅ | 1.9 s |
| 13 | Offline: logging works, sync catches up later | ✅ | 3.5 s |
| 14 | Large data set: 3 years of drinks render fast | ✅ | 4.6 s |
| 15 | Accessibility: every control has a name, a role and a 48 dp target | ✅ | 5.2 s |

Note on flow 4: about 8 s of it is Playwright waiting. The "Added 350 ml tea" undo toast (bottom, 8 s undo window) covers the newest row, and Playwright waits until the row can be tapped. A real user taps the row after the toast has gone. Accepted. ⚠️

## 3. Fixed known issues

### a) The first sign-in must not overwrite the account's settings ✅

- On the first sync, `buildSyncRequest` sends no settings, so the request carries `settings: null`.
- The device then takes the server's settings.
- If the account has no settings yet, the device keeps its own settings and sets a fresh `updatedAt`. A second sync runs right away and pushes them.

Tests:
- `app/src/lib/__tests__/sync.test.ts`, under "first sync after sign in"
- `e2e/sync.mjs`, the tablet step
- E2E flow 10

### b) The "250 ml" reminder action when the app is killed ✅

| Platform | Behaviour |
| --- | --- |
| Android | The action runs in the background and logs 250 ml without opening the app. The background task `bunny-sip-reminder-action` (expo-task-manager plus `Notifications.registerTaskAsync`) is defined at module scope in `app/src/features/reminders/background.ts`, and the custom entry `app/index.ts` imports it before `expo-router/entry`. Android runs the task for action buttons when the app is in the background or killed. |
| iOS | iOS has no headless notification task. The action has `opensAppToForeground: true`. The app opens, `startReminders` reads `getLastNotificationResponseAsync()` and logs the drink. |
| Both | `handleReminderAction` waits for the store to hydrate. It logs each notification once (`handledReminders` keeps the last 20 ids), so the foreground listener, the launch response and the task cannot log twice. It then updates the notification and reschedules. |

Tests: `app/src/features/reminders/__tests__/reminders.test.ts`. These cover logging, dedupe, waiting for hydration, Android task payloads, the launch response, and task registration on Android.

Needs a new native build, because `expo-task-manager` was added and the entry file changed.

### c) The tab bar on the web was pushed off screen ✅

The `TabSlot` container did not shrink and grew to its content's height. It now uses `flex: 1, minHeight: 0`. The tab bar sits at the bottom (y = 783 of 852) and screens scroll on their own. You can see this in every screenshot.

### Security follow-ups in the app ✅

- A watch code that arrives through a deep link shows a warning ("Only approve a code that is shown on your own watch…"). It is never approved automatically, and the user must tap to approve it.
- The app update check only accepts numeric release tags (`/^\d+$/`).
- `INSECURE_URL` gets a friendly message: "The server address has to start with https://".

## 4. HIG / UX checklist

### Accessibility

- ✅ Every button, tab, radio, switch and slider has a name and a role. Flow 15 checks this on every screen.
- ✅ States use `aria-*` props (`aria-checked`, `aria-selected`, `aria-disabled`, `aria-busy`, `aria-valuetext`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-hidden`). React Native maps them on iOS and Android, and react-native-web 0.21 needs them; it ignores `accessibilityState` and `accessibilityValue`.
- ✅ Decorative views (bunny scene, confetti, chart axis, sheet grabber, separators) are hidden from screen readers.
- ✅ Setting rows with a switch can be tapped anywhere on the row. They are one `switch` element, and the inner switch is hidden.
- ✅ Chart columns and calendar days have spoken labels in German and English ("Monday, 2,100 ml, goal reached").
- ✅ The goal stepper announces its value as text ("2,350 ml").
- ⚠️ Locked outfits: react-native-web overrides `aria-disabled` on `Pressable`, so on the web the lock is only in the label ("…, locked"). On native it is announced.

### Touch targets (48 dp)

- ✅ Everything interactive is at least 48 × 48 at 393 dp (flow 15). The week and calendar columns were widened (`-mx-3`) to 48 dp.
- ⚠️ On phones narrower than about 393 dp, week and calendar columns drop below 48 dp. Each day can still be reached through the list below.

### Contrast (WCAG 2.1, measured from the theme tokens)

- ✅ All text tokens are ≥ 4.5:1 in light and dark.
- ✅ Fixed: the cup name on the pink quick-add tile was ink at 80 % (4.06:1). It now uses full ink.
- ⚠️ Some icons on pastel backgrounds are below 3:1 in light mode. Each one is decorative and sits next to text that carries the meaning, so they are accepted:

  | Icon | Contrast |
  | --- | --- |
  | Mint check | 1.71:1 |
  | Primary icon on the secondary background | 1.79:1 |
  | Carrot icon on a card | 2.04:1 |

### Font scaling

- ✅ Rows and tiles use `min-h-*` and wrapping text, not fixed heights.
- ⚠️ Not checked one by one at the largest accessibility sizes on a device. Worth a pass on a real phone at 200 %.

### Reduce Motion

- ✅ No confetti with Reduce Motion on (flow 5). The celebration is short: 1.8 s in total, 1.4 s of confetti, and it plays once a day.
- ✅ On web, toasts use simple fade animations (no worklet warnings).

### Undo and errors

- ✅ Logging a drink (quick add or the sheet), deleting a drink and removing a cup can each be undone from an 8 s toast. Flows 2 and 4 cover it. Editing is an explicit "Save" in a sheet that can be cancelled, so it has no undo.
- ✅ Offline logging works, and sync catches up later (flow 13).
- ✅ Network, rate-limit (429), expired session, wrong watch code, expired code and insecure URL errors each show a friendly sentence.
- ⚠️ The 429 text ("Take a breath, then try again") is generic. The watch code lookup is locked for up to 10 minutes.

### Empty states

- ✅ The Today list, History with no data, the locked Burrow, and the signed-out Account and watch screens each have a friendly empty state with a next step.

### Copy (German and English)

- ✅ Reviewed every string, including the reminder texts, achievements and outfit hints. Fixed these:

  | Area | Before | After |
  | --- | --- | --- |
  | Reminder | "hat Durst auf einen Schluck" | "hätte Lust auf einen Schluck" |
  | Reminder | – | "Dein Glas steht bereit, wann immer du magst" |
  | Achievements | – | "Monatsstar", "Hasenkrone", "Wasserprofi", "Probierhase" |
  | Outfit hint | – | "30-Tage-Serie" |
  | Drink count | – | "1 Getränk" / "n Getränke" |
  | Body sheet text | – | "Wird nur für die Empfehlung genutzt." |

- ✅ Numbers use the device locale (2.350 ml in German, 2,350 ml in English), including the goal stepper and the recommended goal.
- ⚠️ English uses curly and straight apostrophes mixed. Cosmetic.

## 5. Performance

- ✅ Store selectors are narrow. Today needs the whole `entries` and `settings`, and the React Compiler is on.
- ✅ Lists are keyed by `entry.id`.
- ✅ No console errors or warnings in any flow on the web. Fixed along the way:
  - an expo-notifications web warning (now a web stub, `notifications.web.ts`)
  - a Reanimated animation warning from the toaster

3 years of data (6,571 entries, flow 14, web build on a laptop-class CPU):

| Measurement | Time |
| --- | --- |
| Start to Today | 1.16 s |
| Switch to History | 1.18 s |
| Switch to Burrow | 0.85 s |
| Quick add with 3 years stored | 0.97 s |

## 6. Open items

- ⚠️ Needs a native rebuild to try the Android background action and the iOS launch path on real devices. The handler is unit-tested; the OS delivery path cannot run in CI.
- ⚠️ Edge case: if the Android headless task and the foreground app write the store at the same moment, last write wins. The dedupe list prevents double logging, but not a lost write.
- ⚠️ Check font scaling at 200 % on a real device (see above).
- ⚠️ v0.2: the Android widgets (pinning, quick add from the home screen, theme colours) and real store purchases (Play
  license testers, App Store sandbox) need a device and the RevenueCat setup from `docs/plan-plus-christmas.md` section 7.
- ⚠️ v0.2: the watch still draws the bunny when a drink buddy is chosen (no buddy art on Wear OS yet).

## 7. v0.2 pass (Plus, themes, Christmas, widgets), 14 December 2026

- Gates: app lint, typecheck and 148 jest tests; server typecheck and 202 tests; `npm run e2e` 19 of 19 flows (17 to 19 cover
  onboarding without the paywall, a fake yearly purchase and bought boxes credited through the real webhook);
  `npm run e2e:sync` and `npm run e2e:screens` green.
- Manual tour of the web build at 393×852 (light and dark, German): free and Plus Today with the weekly upsell and the
  bonus trail, Burrow with the Christmas collection, buddies, emotes, legendary items and challenges, the challenges
  screen, the shop signed out and signed in, five mystery boxes opened one by one, the paywall both steps, the Plus
  sheet, Settings free and Plus, all four colour themes with the Christmas look off. No page errors.
- Found and fixed in this pass: two Plus asks at once on a finished week, the Christmas palette missing in sheets,
  snow on the collection with the look off, the Christmas greeting wrapping next to the Plus badge, the bonus fact
  repeating the week path, the widget colours ignoring the theme, the trial reminder firing at the purchase hour and
  after a cancel, a race in e2e flow 11.
- New screenshots in `docs/screenshots/` (plus-plans, paywall, shop, challenges, box-reveal, burrow-plus,
  burrow-christmas-buy, today-bonus-trail, theme-lavendel, theme-salbei-dark, settings-plus).
