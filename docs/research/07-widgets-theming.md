# Bunny Sip: home screen widgets, runtime colour themes, seasonal effects

Research date 2026-12-14. Repo state: commit 84e056c. Versions installed in `app/`: expo ~58.1.1 (npm `latest` = 58.1.3; SDK 59 is on the `next` tag only),
react-native 0.88.1, uniwind 1.14.1, expo-sqlite 58.0.18, zustand 5.1, reanimated 4.7.1. React Compiler is on (`app.json` `experiments.reactCompiler`).
Product rules from `docs/research/04-monetization.md` section 7: the small widget and the colour themes are free; the medium quick-add widget needs Plus;
a colour theme changes only background, surfaces, text, borders, primary and secondary (the semantic colours stay the same).
Context7 was not available. Everything below comes from the versioned docs, the npm tarballs (read in the scratchpad) or `app/node_modules` sources.

---

## 1. Home screen widgets (Android first)

### 1.1 Options compared

| | expo-widgets (SDK 58, `~58.0.33`) | react-native-android-widget `0.26.1` (published 2026-12-04) |
|---|---|---|
| Platforms | iOS widgets + Live Activities; Android widgets are opt-in (`enableAndroid: true`) | Android only |
| UI | `'widget'` directive functions, `@expo/ui/jetpack-compose` (Glance) on Android, `@expo/ui/swift-ui` on iOS | JSX primitives `FlexWidget`, `TextWidget`, `ImageWidget`, `SvgWidget`, `IconWidget`, `ListWidget`, `OverlapWidget` |
| JS runtime | Separate, isolated Hermes runtime: "cannot perform asynchronous work, import other modules, or access your app's runtime or in-memory state" | The full app bundle runs as a **headless JS task** (`AppRegistry.registerHeadlessTask('RNWidgetBackgroundTask')`, 30 s timeout) in the app process |
| Tap that changes data | Android: `clickable` modifier (new in 58.0.33) / Button `onPress` returns **new widget props only**; stored in the widget's own SharedPreferences (`expo.modules.widgets`) | `clickAction="ADD"` + `clickActionData` -> your `widgetTaskHandler` gets `WIDGET_CLICK` and can run any app code (zustand store, expo-sqlite, fetch) |
| App learns about taps | `addUserInteractionListener` "only fires while the app process is alive"; no props getter on Android (`getTimeline` is iOS only) | Not needed: the handler writes to the app store itself |
| Deep link on tap | `openURL` modifier (Android, new in 58.0.33) | `clickAction="OPEN_URI"` + `clickActionData={{ uri: 'bunnysip://plus' }}`, or `OPEN_APP` |
| Update from app | `Widget.updateSnapshot(props)`, `reload()` | `requestWidgetUpdate({ widgetName, renderWidget, widgetNotFound })`, `requestWidgetUpdateById` |
| Periodic refresh | not documented on Android | `updatePeriodMillis` (min 1 800 000 = 30 min) -> handler gets `WIDGET_UPDATE` |
| Light/dark | `environment.colorScheme` | `renderWidget({ light: <W/>, dark: <W/> })` |
| Expo | first party, config plugin | ships an Expo config plugin (`app.plugin.js`), peer `expo >=54`; developed against RN 0.88.1 |

**Verdict.** Use **react-native-android-widget** for Android now. expo-widgets is in SDK 58 and does support Android, but its isolated runtime cannot write a drink entry
into the app's store when the app is killed, and Android has no API to read back what a widget tap changed. That breaks the core quick-add requirement
("log a drink without opening the app, synced later"). For iOS later, re-evaluate expo-widgets (iOS 17 interactive `Button` + `target`), which hits the same
"how does the tap reach the app's data" problem; see 1.9. Other options (@bacons/apple-targets with native SwiftUI + App Intents, hand-written Glance in a
local config plugin) cost more native code and are not needed for Android.

Sources:
- https://docs.expo.dev/versions/v58.0.0/sdk/widgets/ (platforms, `enableAndroid`, isolated runtime, `updateSnapshot`, `addUserInteractionListener`, `widgetsDirectory`, Android limits)
- expo-widgets 58.0.33 CHANGELOG + `android/.../WidgetInteractionAction.kt`, `WidgetsStorage.kt` (props go to SharedPreferences; no read API exported in `build/Widgets.d.ts`)
- https://saleksovski.github.io/react-native-android-widget/docs/tutorial/register-widget-expo
- https://saleksovski.github.io/react-native-android-widget/docs/tutorial/register-task-handler
- https://saleksovski.github.io/react-native-android-widget/docs/handling-clicks
- https://saleksovski.github.io/react-native-android-widget/docs/update-widget and .../docs/api/request-widget-update
- npm tarball react-native-android-widget@0.26.1: `src/config-plugin.type.ts`, `src/api/register-widget-task-handler.tsx`, `src/api/request-widget-update.tsx`, `src/widgets/utils/click-action.ts`, `src/AndroidWidget.ts`, `android/.../RNWidgetBackgroundTaskWorker.java`

### 1.2 Install and config plugin

```sh
cd app && npx expo install react-native-android-widget   # then a new dev build / prebuild, not Expo Go
```

`app/app.json` plugins (types from `config-plugin.type.ts`):

```json
["react-native-android-widget", {
  "fonts": ["./node_modules/@expo-google-fonts/fredoka/600SemiBold/Fredoka_600SemiBold.ttf",
            "./node_modules/@expo-google-fonts/nunito/800ExtraBold/Nunito_800ExtraBold.ttf"],
  "widgets": [
    { "name": "Progress", "label": "Bunny Sip", "description": "Today's progress",
      "minWidth": "110dp", "minHeight": "110dp", "targetCellWidth": 2, "targetCellHeight": 2,
      "previewImage": "./assets/widget/progress-preview.png", "resizeMode": "horizontal|vertical",
      "updatePeriodMillis": 1800000 },
    { "name": "QuickAdd", "label": "Bunny Sip Quick add", "description": "Progress and three quick add cups (Plus)",
      "minWidth": "250dp", "minHeight": "110dp", "targetCellWidth": 4, "targetCellHeight": 2,
      "previewImage": "./assets/widget/quickadd-preview.png", "resizeMode": "horizontal|vertical",
      "updatePeriodMillis": 1800000 }
  ]
}]
```

Notes:
- `ResourcePath` must start with `./` or `../`; the font paths above exist in `app/node_modules`. Widget text then uses `style={{ fontFamily: 'Fredoka_600SemiBold' }}`.
- `updatePeriodMillis` 30 min is the floor; it handles the day rollover (handler recomputes `todayStats(..., new Date())`).
- Optional: `widgetCategory: "home_screen|keyguard"` for lock screen hosts (Android 16 QPR2).
- Preview PNGs: generate them with the art pipeline (`tools/art`), which already builds watch drawables.
- `app/android` stays generated (CLAUDE.md rule). The plugin writes the provider classes into `<package>.widget`.

### 1.3 Entry point and headless handler

`app/index.ts` already registers headless work before `expo-router/entry` (reminder action task). Add the widget handler the same way:

```ts
// app/index.ts
import './src/features/reminders/background'
import './src/features/widget/register'   // registerWidgetTaskHandler, Android only
import 'expo-router/entry'
```

`react-native-web`'s `AppRegistry` has no `registerHeadlessTask` (checked `node_modules/react-native-web/dist/exports/AppRegistry`), so guard it like `background.ts` does:

```ts
// src/features/widget/register.ts
import { Platform } from 'react-native'
import { registerWidgetTaskHandler } from 'react-native-android-widget'
import { widgetTaskHandler } from './task'
if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler)
```

```tsx
// src/features/widget/task.tsx
'use no memo' // React Compiler is on; the library throws "Invalid hook call" otherwise (message in build-widget-tree.ts)
import type { WidgetTaskHandlerProps } from 'react-native-android-widget'
import { useApp, whenHydrated } from '@/store'
import { renderFor } from './render'
import { widgetModel } from './model'

export async function widgetTaskHandler({ widgetInfo, widgetAction, clickAction, clickActionData, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED') return
  await whenHydrated()                       // same helper the reminder action uses
  if (widgetAction === 'WIDGET_CLICK' && clickAction === 'ADD') {
    const model = widgetModel(useApp.getState(), new Date())
    const cup = model.cups.find((c) => c.id === clickActionData?.cupId)
    if (!model.locked && cup) useApp.getState().logDrink({ drink: cup.drink, amountMl: cup.amountMl })
    // optional: void syncNow() (src/lib/sync.ts); otherwise the next app start pushes it
  }
  renderWidget(renderFor(widgetInfo.widgetName, widgetModel(useApp.getState(), new Date())))
}
```

How the task runs: the native side starts `RNWidgetBackgroundTask` (WorkManager headless task, 30 s, allowed in foreground). If the app process is alive it
runs in the same JS runtime, so it touches the **same zustand store instance** (no race with the open app). If the app is killed, the bundle boots headless,
the store hydrates from `expo-sqlite/kv-store`, the entry is appended and persisted. This is exactly the pattern of `handleReminderAction` in
`src/features/reminders/index.ts` (whenHydrated -> logDrink), which already works headless on Android.

Persistence caveat: zustand `persist` writes with `storage.setItem` without awaiting. The kv-store write is queued to native right away, and the headless
task process normally lives on after the handler resolves, so the risk is small (same as the reminder action today). If it ever shows up, await a
`syncNow()` or a short explicit `Storage.setItemAsync` flush before returning.

### 1.4 Data the widget shows (pure, testable)

```ts
// src/features/widget/model.ts  (pure, no RN imports)
export type WidgetModel = { drankMl: number; goalMl: number; percent: number; status: BunnyStatus; cups: Cup[]; locked: boolean; units: Units }
export function widgetModel(s: Pick<AppState, 'entries' | 'settings'> & { plus?: Entitlement }, now: Date): WidgetModel {
  const t = todayStats(s.entries, s.settings, now)          // shared/stats.ts
  return { drankMl: t.drankMl, goalMl: t.goalMl, percent: Math.round(t.progress * 100), status: t.status,
           cups: s.settings.cups.slice(0, 3), locked: !isPlusActive(s.plus, now), units: s.settings.units }
}
```

- Cups: `settings.cups` (favourite cups, `shared/types.ts:56`), same first three as `features/today/quick-add.tsx`.
- Plus: there is no entitlement in the store yet (grep found none). Store it locally with an expiry (`{ active, expiresAt }`) so the headless handler can
  decide offline, and re-check in the handler on every `ADD` (a stale unlocked widget after Plus ended must not log; it re-renders locked).
- Colour theme: read the persisted colour theme (section 2) and pass its light and dark palette.

### 1.5 Rendering

```tsx
// src/features/widget/QuickAddWidget.tsx
'use no memo'
import { FlexWidget, ImageWidget, SvgWidget, TextWidget } from 'react-native-android-widget'
export function QuickAddWidget({ m, c }: { m: WidgetModel; c: ThemeColors }) {
  return (
    <FlexWidget style={{ height: 'match_parent', width: 'match_parent', backgroundColor: c.card, borderRadius: 24, padding: 12, flexDirection: 'row' }}
      clickAction="OPEN_APP">
      <SvgWidget svg={ringSvg(m.percent, c)} style={{ height: 72, width: 72 }} />
      <ImageWidget image={WIDGET_BUNNY[m.status]} imageWidth={64} imageHeight={80} />
      {m.locked
        ? <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: 'bunnysip://plus' }} accessibilityLabel="Bunny Sip Plus" style={{ /* lock chip */ }}>
            <TextWidget text="🔒 Plus" style={{ color: c.foreground, fontFamily: 'Nunito_800ExtraBold' }} />
          </FlexWidget>
        : m.cups.map((cup) => (
            <FlexWidget key={cup.id} clickAction="ADD" clickActionData={{ cupId: cup.id }} accessibilityLabel={`${cup.amountMl} ml`}
              style={{ backgroundColor: c.secondary, borderRadius: 18, padding: 8 }}>
              <TextWidget text={amountLabel(cup, m.units)} style={{ color: c.foreground, fontSize: 14 }} />
            </FlexWidget>
          ))}
    </FlexWidget>
  )
}
// render.tsx: renderFor(name, m) => ({ light: <W m={m} c={palette(theme).light}/>, dark: <W m={m} c={palette(theme).dark}/> })
```

- Primitives return `null`; the library walks the JSX tree (`buildWidgetTree`), so no hooks, no context, plain props only.
- Progress ring: `SvgWidget` takes an SVG string, so build the ring with a tiny `ringSvg(percent, colors)` helper (two `<circle>` with `stroke-dasharray`).
- Bunny image: `ImageWidget` takes `require()`, `http(s):` or `data:image` sources. The painted art is 1280x1600 webp (`components/bunny/art.ts`), far too
  big for a RemoteViews bitmap. Export small widget bunnies (e.g. 192x240 PNG/webp per status) from `tools/art` and keep them in their own map.
- Locked preview: render the real progress plus greyed cups and a lock chip; the whole widget or chip uses `OPEN_URI` `bunnysip://plus`.
  The scheme is `bunnysip` (`app.json`); Expo Router enables deep links for every route automatically, so the paywall needs a route file
  `src/app/plus.tsx` (none exists yet). Test with `npx uri-scheme open bunnysip://plus --android`.
  Sources: https://docs.expo.dev/linking/overview/ , https://docs.expo.dev/linking/into-your-app/

### 1.6 Updating the widget from the app

Add a `startWidgetUpdates()` next to `startAutoSync()` / `startReminders()` (wired in `src/features/services.tsx`):

```ts
export function startWidgetUpdates(): () => void {
  if (Platform.OS !== 'android') return () => undefined
  const refresh = debounce(() => {
    for (const widgetName of ['Progress', 'QuickAdd'])
      void requestWidgetUpdate({ widgetName, renderWidget: () => renderFor(widgetName, widgetModel(useApp.getState(), new Date())) })
  }, 500)
  const off = useApp.subscribe((s, p) => { if (s.entries !== p.entries || s.settings !== p.settings || s.plus !== p.plus) refresh() })
  const offTheme = usePrefs.subscribe((s, p) => { if (s.colorTheme !== p.colorTheme) refresh() })
  const app = AppState.addEventListener('change', (st) => st === 'active' && refresh())
  refresh()
  return () => { off(); offTheme(); app.remove() }
}
```

`requestWidgetUpdate` calls `getWidgetInfo(name)` and draws every placed instance; `widgetNotFound` fires if none is placed. Native code can also trigger
`RNWidgetJsCommunication.requestWidgetUpdate` (not needed). Sync: entries written by the widget get `updatedAt` after `lastSyncedAt`, so the existing
`buildSyncRequest` pushes them on the next sync (app start / foreground / 3 s debounce in `startAutoSync`).

### 1.7 Testable without a device

- `widgetModel()` and `ringSvg()`: plain jest unit tests (also locked/unlocked, day rollover with `dayStart`, Plus expiry).
- `widgetTaskHandler`: jest-expo runs with `Platform.OS === 'ios'`, where `AndroidWidget` falls back to a noop module (`src/AndroidWidget.ts`), so the import is
  safe. Call the handler directly with a mocked `renderWidget` and assert: entry appended for `ADD` when Plus, nothing logged when locked, re-render called,
  `WIDGET_DELETED` ignored. Inspect the JSX passed to `renderWidget` (`call.light.props...`) or call the widget component as a function and walk its tree.
  The package's `react-native` field points at `src/` (TypeScript); if Jest picks that, add `react-native-android-widget` to `transformIgnorePatterns`.
- `register.ts`: test that it does not call `registerWidgetTaskHandler` on non-Android.
- Not testable off-device: the actual drawing (`WidgetPreview` and `createPreview` are native; noop off Android), launcher behaviour, deep link from the
  home screen, headless boot when killed. Check on an emulator; a `WidgetPreview` block in `/dev/gallery` (Android only) helps screenshots.
- Web build: nothing to render; keep the widget folder out of web paths via the Platform guard.

### 1.8 Checklist / gotchas
- `'use no memo'` at the top of every widget file and the handler (React Compiler on).
- No hooks in widget components; pass everything as props.
- Keep the handler fast (30 s limit); no network wait before `renderWidget`.
- Translate labels with `t()` from `@/lib/lang` (it works headless, the reminder action already uses it).
- Plus check in the handler, not only in the UI.

### 1.9 iOS later (open question)
expo-widgets on iOS: interactive `Button` with `target` + `onPress` (iOS 17+) returns new props that "the runtime persists", but the app only hears about
it through `addUserInteractionListener` while alive, and `getTimeline()` (iOS) is the only read path. A pending-adds list kept in props and drained on app
start may work but is not documented; the robust iOS path is an App Intent writing to App Group storage (native code via @bacons/apple-targets, already in
PLAN 2.3 for the Apple Watch). Decide when iOS widgets are scheduled; share `widgetModel()` either way.

---

## 2. Runtime colour themes with uniwind 1.14.1

### 2.1 What uniwind offers (verified in docs and `node_modules/uniwind`)

- Themes are `@variant <name> { --color-...: ... }` blocks inside `@layer theme { :root { ... } }`; extra names must be listed in `withUniwindConfig(..., { extraThemes: [...] })`
  (`metro.config.js`) and Metro restarted. Every theme must define the same variables.
- `Uniwind.setTheme(name | 'light' | 'dark' | 'system')`, `useUniwind() -> { theme, hasAdaptiveThemes }`, `<ScopedTheme theme="...">` (1.4+), `useCSSVariable`,
  `Uniwind.getCSSVariable`, `Uniwind.updateCSSVariables(theme, { '--color-x': value })`.
- From `src/core/config/config.common.ts`: only `system` is adaptive. `setTheme('<custom>')` sets `hasAdaptiveThemes = false`, so a custom theme **stops
  following the system light/dark** (the Appearance listener only switches when adaptive). `setTheme('light'|'dark')` also calls `Appearance.setColorScheme`,
  forcing the OS appearance for the app.
- From `src/bundler/css-processor/matches.ts`: the `dark:` variant compiles to `currentThemeName === "dark"` exactly. Under a theme called `lavendel-dark`
  every `dark:` class (12 in the app: card, burrow chips, outfit grid, badge) would stop applying.
- `updateCSSVariables(theme, vars)`: native writes getters into `UniwindStore.vars[theme]` and notifies `StyleDependency.Variables` (style caches subscribed to
  that dependency are dropped); web writes into a `<style id="uniwind-dynamic-styles">` with `.light{}` / `.dark{}` rules, and uniwind always puts the current
  theme class on `<html>` (`components/web/rnw.ts`), so it works in the Playwright web build too. Docs: "the variable must be defined in your theme",
  "Variable changes are persisted per theme", "Updates only trigger component re-renders if the modified theme is currently active", changes apply synchronously.

Sources: https://docs.uniwind.dev/theming/custom-themes.md , https://docs.uniwind.dev/theming/basics.md , https://docs.uniwind.dev/theming/update-css-variables.md ,
https://docs.uniwind.dev/api/scoped-themes.md , https://docs.uniwind.dev/theming/style-based-on-themes.md , https://docs.uniwind.dev/llms.txt ;
`app/node_modules/uniwind/src/core/config/{config.common,config.native,config}.ts`, `src/core/native/store.ts`, `src/bundler/css-processor/{matches,processor}.ts`,
`dist/metro/index.d.ts` (`extraThemes`).

### 2.2 Two ways

**A. Registered themes** (`erdbeere-light`, `erdbeere-dark`, ..., `weihnachten-dark` = 10 `@variant` blocks, `extraThemes`, a hook that listens to `Appearance`
and calls `Uniwind.setTheme(`${colour}-${scheme}`)`). Pros: pure CSS, `<ScopedTheme>` previews in the picker. Cons: loses adaptive mode, so you rebuild system
following yourself; breaks all `dark:` classes (rewrite them as tokens); 10 blocks x 17 variables to keep in sync with `src/theme/colors.ts`; Metro restart per change.

**B. Keep only `light` and `dark`, swap their values at runtime with `updateCSSVariables` (recommended).** System light/dark keeps working untouched
(`userInterfaceStyle: automatic`, adaptive `system` theme), `dark:` classes keep working, no Metro config change, and the palettes live in one TypeScript file
that also feeds SVG/Skia (`useThemeColors`) and the widget. `global.css` keeps the Erdbeere values as the defaults (required: variables must exist in CSS).

### 2.3 Recommended implementation (B)

```ts
// src/theme/colors.ts  (single source of truth for themed colours)
export const COLOR_THEMES = ['erdbeere', 'lavendel', 'salbei', 'pfirsich', 'weihnachten'] as const
export type ColorTheme = (typeof COLOR_THEMES)[number]
type Themed = Pick<ThemeColors, 'background' | 'foreground' | 'card' | 'muted' | 'mutedForeground' | 'primary' | 'primaryForeground' | 'secondary' | 'secondaryForeground' | 'border' | 'input' | 'ring'>
export const themes: Record<ColorTheme, { light: Themed; dark: Themed }> = { erdbeere: { light: {...current light}, dark: {...current dark} }, lavendel: {...}, ... }
const semantic = { light: { water, waterDeep, carrot, mint, destructive }, dark: {...} }   // unchanged by themes

/** Weihnachten only in season; outside it the stored choice falls back to Erdbeere. */
export const activeTheme = (chosen: ColorTheme, now: Date): ColorTheme => chosen === 'weihnachten' && !isChristmasSeason(now) ? 'erdbeere' : chosen

const cssName = (k: string) => `--color-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`   // mutedForeground -> --color-muted-foreground
export function applyColorTheme(theme: ColorTheme) {
  for (const scheme of ['light', 'dark'] as const)
    Uniwind.updateCSSVariables(scheme, Object.fromEntries(Object.entries(themes[theme][scheme]).map(([k, v]) => [cssName(k), v])))
}

export function useThemeColors(): ThemeColors {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light'
  const theme = activeTheme(usePrefs((s) => s.colorTheme), new Date())
  return { ...semantic[scheme], ...themes[theme][scheme] }
}
```

Persistence: add `colorTheme: ColorTheme` (default `'erdbeere'`) to `src/features/settings/prefs.ts` (device-only, persisted via `expo-sqlite/kv-store` like
`haptics`). If the theme should follow the account across devices, put it in the synced `Settings` (shared types + server validation) instead; device-only
is the smaller change.

Applying at the right time:
- In prefs `onRehydrateStorage` (like `setHapticsEnabled`) call `applyColorTheme(activeTheme(s.colorTheme, new Date()))`, and in `setColorTheme` call it before `set`.
- Also in `RootLayout` (`src/app/_layout.tsx`): `useLayoutEffect(() => applyColorTheme(active), [active])`. Reason: uniwind's `__reinit` (when
  `global.css` loads, and on dev fast refresh of the CSS) rebuilds `UniwindStore.vars` from CSS and drops runtime overrides; the effect re-applies them.
  RootLayout already renders nothing until the store is hydrated, so there is no visible Erdbeere flash.
- `navigationTheme(colors, dark)` and `GestureHandlerRootView` background already use `useThemeColors()`, so they follow automatically. The native
  window background (`app.json` `backgroundColor`, splash) stays Erdbeere; optionally call `expo-system-ui` `setBackgroundColorAsync(colors.background)`.

Picker previews: `ScopedTheme` only knows registered themes, so with B draw the swatches/mini cards from `themes[x][scheme]` with inline `style` colours.

Tests (jest, no device): every theme has every `Themed` key in both schemes; WCAG contrast (foreground/background and mutedForeground/background >= 4.5,
as the comment in `global.css` requires); `activeTheme` season fallback; `applyColorTheme` calls `Uniwind.updateCSSVariables` with `--color-*` names
(spy; `UniwindStore.vars` defaults to `{}`, so the real call is also safe in jest); settings screen persists the choice. Visual check in the web build
(Playwright `e2e/screens.mjs`), since `updateCSSVariables` works on web.

### 2.4 Weihnachten
A fifth palette in the same map (light + dark), offered in the picker only in season (e.g. 1 to 26 December, `isChristmasSeason(now)` in `shared/` or
`theme/`), with `activeTheme` falling back afterwards. Pair it with the snowfall and fairy lights overlay (section 3) on the Today hero while active.

---

## 3. Snowfall and fairy lights: reuse from `app/src/components/bunny/Weather.tsx`

- Snowfall exists: `KINDS.snowfall` (sprite `weatherArt.snowflake`, 14 particles, 9 s period, sway 18, spin 90). Render `<Weather id="snowfall" width height paused />`
  as the overlay; no new code. It is also the `snowfall` weather item from the Burrow shop; the seasonal overlay can reuse the component without owning the item.
- Reusable building blocks: `Particles`/`Particle` (one shared clock for all particles, golden-ratio spread of x and phase, fade in/out), `useClock(enabled, period)`
  from `Companion.tsx` (linear 0..1 loop), `useLoop(enabled, halfPeriod, delay)` from `Bunny.tsx` (eased ping-pong), the `paused || useReducedMotion()`
  freeze, and `pointerEvents="none" aria-hidden` on `StyleSheet.absoluteFill`.
- Fairy lights: new small component in the same style. One `useClock(!still, 2400)` drives all bulbs; each bulb is an `Animated.View` circle whose opacity is
  `0.35 + 0.65 * (0.5 + 0.5 * Math.sin((clock + i * 0.618) * 2 * Math.PI))`; the wire is a static `react-native-svg` path (sag curve) across the hero top;
  bulb colours from fixed semantic colours (not theme colours). Same `Props` shape as `Weather` (`width`, `height`, `paused`).
- `hero-backdrop.tsx` already measures the hero and passes `paused`; add the seasonal overlay there.
