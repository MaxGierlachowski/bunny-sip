# 03 – Tooling and Stack Research (Bunny Sip)

Research date: **2026-12-07**. Versions come from the npm registry (`dist-tags.latest`) and GitHub star counts and push dates (via ungh.cc) on that day. Star counts are rounded. "Pushed" means the date of the last push to the default branch.

Scope: a cute, bunny-themed hydration tracker built with Expo SDK 58 and expo-router for Android and iOS. It includes Wear OS and Apple Watch companions and a Hono backend on Dokploy with login and cloud sync. Where possible it matches the sibling project's stack: uniwind, react-native-reusables-style `src/components/ui`, sonner-native, lucide-react-native, TanStack Query, and Hono on Node 24 with type stripping.

> **Baseline versions for SDK 58** (from `expo@58.1.1` `bundledNativeModules.json`): React Native **0.88.1**, React **19.3.0**, Reanimated **4.7.1** (npm latest 4.8.1), react-native-worklets **0.13.0**, Gesture Handler **~3.3**, Screens **~4.30**, Skia **2.14.0**, lottie-react-native **~7.5.0**, react-native-svg **15.16**, expo-widgets **~58.0.31**, @expo/ui **~58.1**. SDK 58 shipped on 2026-10-15 and targets iOS 27. Android uses compileSdk 37, and R8 is on by default in release builds. Always add native deps with `npx expo install` so the versions stay aligned.

---

## 1. Claude Code skills, plugins and MCP servers

### 1.1 Overview

| Tool | Type | Version / activity | Stars | License | Verdict |
|---|---|---|---|---|---|
| **Expo plugin** (`expo/skills`) | Plugin: 24 skills, the Expo MCP server, and hooks | authored 1.12.5; pushed 2026-12-04 | 4.3k | MIT | **Install.** Official. Partner-tier in the Anthropic plugin directory. |
| **Context7** (`upstash/context7`) | MCP (also a plugin) | `@upstash/context7-mcp` 4.9.7 (2026-12-07) | 66k | MIT | **Install.** Version-accurate docs for uniwind, Better Auth, Drizzle, Hono and others. |
| **Software Mansion skills** (`software-mansion-labs/skills`) | Plugin / skills | pushed 2026-11-24 | 313 | see repo | **Install.** Written by the Reanimated, Gesture Handler and Worklets authors. Covers Reanimated 4 CSS animations, Skia, shaders and worklets. |
| **Callstack agent-skills** (`callstackincubator/agent-skills`) | Plugin / skills | pushed 2026-10-08 | 1.7k | MIT | **Install** `react-native-best-practices`. Based on Callstack's performance guide. |
| **Vercel agent-skills**: `vercel-react-native-skills` | Skill | pushed 2026-11-20 | 35.6k (whole repo) | MIT | Optional. Short rule list (expo-image, Pressable, lists). Overlaps heavily with the Callstack and SWM skills. |
| **Trail of Bits skills** (`trailofbits/skills`) | Plugin marketplace (35+ plugins) | pushed 2026-12-02 | 8.7k | CC BY-SA 4.0 | **Install selectively**: general security and code-audit plugins. Its mobile plugins focus on APK and Firebase scanning. |
| **OWASP secure-agent-playbook**: `mobile-code-review` | Skill | pushed 2026-10-15 | 254 | OWASP (CC BY-SA) | **Install.** Official OWASP project, checks against MASVS v2.1. It targets native code, so it suits the Kotlin and Swift watch code. |
| `transilienceai/communitytools`: `mobile-security` | Skill | pushed 2026-07 | 640 | see repo | Optional. Has a React Native/Hermes reference for MASVS/MASTG pentesting. Community-maintained. |
| **frontend-design** (Anthropic) | Plugin (1 skill) | 1.1.1 | (claude-plugins-official 49k) | Apache-2.0 | **Install.** Gives screens a distinctive visual direction instead of generic AI UI. |
| **Design** plugin (Anthropic knowledge-work) | Plugin: accessibility-review, design-critique, design-system, ux-copy | 1.2.0 | n/a | Apache-2.0 | Optional. `accessibility-review` and `ux-copy` are useful. It bundles many SaaS MCPs (Figma, Slack and others), so enable only what you need. |
| **ui-ux-pro-max** (`nextlevelbuilder/ui-ux-pro-max-skill`) | Skill (Python search script) | pushed 2026-12-06 | 160k | MIT | Optional, for ideation only. Large palette and font catalogue. It becomes redundant once our tokens exist, and it needs Python. |
| **HeroUI Native skill + MCP** | Skill / MCP | follows heroui-native 1.1.2 | n/a | Apache-2.0 | Only if we adopt HeroUI Native (see §2). |
| **Playwright MCP** (`microsoft/playwright-mcp`) | MCP (plugin `playwright`) | `@playwright/mcp` 0.0.86 | 40.6k | Apache-2.0 | **Install.** Lets the agent drive and screenshot the Expo web export. |
| `anthropics/skills`: `webapp-testing` | Skill | pushed 2026-12-04 | 205k | Apache-2.0 / source-available | Optional. Playwright recipes for local web apps. |
| RNTL `react-native-testing` skill (ships in `callstack/react-native-testing-library`) | Skill | RNTL 14.1.1 | 3.4k | MIT | **Install.** Prevents agents from writing RNTL v13-style synchronous tests (v14 APIs are async). |
| **Better Auth skills** (`better-auth/skills`) | Skills | pushed 2026-10-19 | 234 | MIT | Optional. Use Context7 for Better Auth docs in any case. |
| **Hono skills** (`honojs/skills`) | Skills | pushed 2026-10-15 | 22 | MIT | Optional and very new. |
| **Dokploy MCP** (`Dokploy/mcp`) | MCP (`@dokploy/mcp`) | pushed 2026-12-04 | 450 | Apache-2.0 | Optional. Exposes 508 tools for the whole Dokploy API. Use a **scoped API key**, put it only in `.mcp.json` env or local settings, and never commit it. |
| **Remotion skills** (`remotion-dev/skills`) | Skills | pushed 2026-12-02; remotion 4.0.549 | 8.9k (remotion 78k) | Remotion License (free for individuals and companies of ≤3 people; paid company license above that) | **Install when making store and marketing videos.** `@remotion/lottie` can reuse our Lottie assets. |
| **mcp-video / Kinocut** (`kyanitelabs/mcp-video`) | MCP (FFmpeg) | pushed 2026-12-05 | 300 | see repo | Optional. Trims, concatenates and captions screen recordings for store previews. Needs Python and ffmpeg. |
| **LottieFiles Creator MCP** | Hosted MCP (`creator.mcp.lottiefiles.com/mcp`) | vendor service | n/a | LottieFiles ToS | Optional. Generates and edits Lottie animations from prompts, for celebrations and loaders. |
| **Rive MCP (official)** | Built into the Rive desktop editor (macOS/Windows only) | vendor | n/a | Rive ToS | Optional. Lets the agent build state machines inside the editor. Does not work on Linux. |
| `odu33104/rive-mcp` | MCP (editor-less) | pushed 2026-12-01 | 38 | see repo | Experimental. Creates and renders `.riv` files headlessly. Too immature to rely on. |
| **Expo MCP server** (`mcp.expo.dev`) | Remote MCP, bundled in the Expo plugin | free plan available | n/a | Expo ToS | Included with the Expo plugin. Local capabilities (screenshots, taps, DevTools) need `expo-mcp` and `EXPO_UNSTABLE_MCP_SERVER=1 npx expo start`, plus a local simulator or emulator. That rules them out in our Linux sandbox, which has no KVM. |

Skipped: `react-native-best-practices` by Petro Nazarenko (community copy that duplicates Callstack's), "Skills For Real React/React Native Engineers" (40+ skills, too broad, and its "privileged" reach was flagged), and the "Mobile Release Check" plugin (worth a look before store submission).

### 1.2 Notes on the important ones

- **Expo plugin skills**: `expo-overview` (the entry point), `expo-project-structure`, `expo-router`, `expo-animation`, `expo-native-ui`, `expo-design-system`, `expo-ui`, `expo-data-fetching`, `expo-module` (needed for our Wear OS and watch bridge modules), `expo-dev-client`, `expo-upgrade`, and the paid-EAS ones (`eas-app-stores`, `eas-workflows`, `eas-update`, `eas-simulator` and others). The plugin's description says which skills need paid EAS. The plugin also registers the remote Expo MCP server automatically.
- **Context7**: works without a key, but a free API key raises rate limits. Add a CLAUDE.md line: *"Use Context7 for library docs (uniwind, Better Auth, Drizzle, Hono, Reanimated, Skia, Rive)"*.
- **Security**: none of the skills is specific to React Native. Combine them like this:
  - OWASP `mobile-code-review` for the Kotlin and Swift watch code and native modules.
  - Trail of Bits for general audits and supply chain.
  - Claude Code's built-in `/security-review` on every PR.
  - A short project checklist in CLAUDE.md: tokens only in `expo-secure-store`, no secrets in `EXPO_PUBLIC_*`, TLS only, Health data permissions, Better Auth `trustedOrigins`.

### 1.3 How to install in the repo (team-shared)

Committed files:

1. **`.claude/settings.json`** declares marketplaces and enabled plugins, so every teammate and cloud session gets the same plugins:

```jsonc
{
  "extraKnownMarketplaces": {
    "swmansion": { "source": { "source": "github", "repo": "software-mansion-labs/skills" } },
    "callstack-agent-skills": { "source": { "source": "github", "repo": "callstackincubator/agent-skills" } },
    "trailofbits": { "source": { "source": "github", "repo": "trailofbits/skills" } }
  },
  "enabledPlugins": {
    "expo@claude-plugins-official": true,
    "context7@claude-plugins-official": true,
    "frontend-design@claude-plugins-official": true,
    "playwright@claude-plugins-official": true,
    "skills@swmansion": true,
    "react-native-best-practices@callstack-agent-skills": true
  }
}
```

(Check the exact plugin names in each marketplace with `/plugin` after adding it. Callstack's announcement uses `react-native-best-practices@callstack-agent-skills`, and SWM uses `skills@swmansion`.)

2. **`.mcp.json`** (project-scoped MCP servers, committed; secrets come from env vars):

```json
{
  "mcpServers": {
    "context7": { "type": "http", "url": "https://mcp.context7.com/mcp", "headers": { "CONTEXT7_API_KEY": "${CONTEXT7_API_KEY}" } },
    "expo": { "type": "http", "url": "https://mcp.expo.dev/mcp" },
    "playwright": { "command": "npx", "args": ["-y", "@playwright/mcp@latest", "--headless"] },
    "dokploy": { "command": "npx", "args": ["-y", "@dokploy/mcp@latest"], "env": { "DOKPLOY_URL": "${DOKPLOY_URL}", "DOKPLOY_API_KEY": "${DOKPLOY_API_KEY}" } }
  }
}
```

Leave out any server that a plugin already provides (Expo and Context7 come with their plugins). Don't configure the same server twice.

3. **Skills vendored as files** (`.claude/skills/<name>/SKILL.md`) for skills that have no plugin. The `skills` CLI writes `.agents/skills` and symlinks `.claude/skills`:

```bash
npx skills@latest add callstack/react-native-testing-library --skill react-native-testing --agent claude-code
npx skills@latest add OWASP/secure-agent-playbook --skill mobile-code-review --agent claude-code
npx skills@latest add remotion-dev/skills --agent claude-code          # only in the marketing/video package
```

Commit the vendored skill folders so cloud sessions get them, and pin them by reviewing diffs on `npx skills update`. **Read every third-party SKILL.md and script before committing it.** Skills are prompt plus code, so treat them as dependencies.

---

## 2. UI component library

### 2.1 Comparison

| Library | Version (2026-12-07) | Stars / activity | License | Styling engine | uniwind | Notes |
|---|---|---|---|---|---|---|
| **react-native-reusables** (shadcn/ui for RN) | CLI `@react-native-reusables/cli` 0.7.1 (2026-03); `@rn-primitives/*` 1.5.x | 8.7k; pushed 2026-11-17 | MIT | NativeWind **or Uniwind** | **Yes (official option)** | Components are copied into `src/components/ui` and owned by us. Accessibility comes from `@rn-primitives` (Radix-like roles, focus, a11y props). Same pattern as the sibling project. README still says "work in progress". The CLI publishes rarely, but the copied code means low lock-in. |
| **HeroUI Native** | 1.1.2 (released 2026-12-07) | 3.7k; very active | Apache-2.0 | **Uniwind only** (Tailwind v4) | **Native** | Stable since March 2026. About 40 components, including BottomSheet, Dialog, Toast, Slider, InputOTP, Select, Tabs and Skeleton. Animations are built in and respect Reduce Motion. v1.0.11 explicitly supports **SDK 58, RN 0.88, Reanimated 4.7 and RNGH 3**. Ships an agent skill and MCP server. Peer deps: `@lodev09/react-native-true-sheet` and `expo-blur`. It's an npm package, not owned code, so customising means slots and props. |
| **gluestack-ui v5** | `@gluestack-ui/core` 5.0.16 | 5.4k; pushed 2026-12-01 | MIT | NativeWind v5 **or Uniwind** | Yes (Expo only) | Copy-paste components plus a CLI. v5 has been stable since 2026-06-25. Bigger and more "enterprise" look. NativeWind v5 needs a lightningcss pin. |
| **Tamagui** | 3.3.3 | 14.3k; very active | MIT | Own engine and compiler (v3 adds Tailwind-like class syntax) | **No** | Powerful, but a different styling paradigm from the sibling. More config and compiler surface. |
| **NativewindUI** | n/a (paid) | 755; repo last pushed 2025-10 | Commercial ($99/quarter or $299 lifetime) | NativeWind | Partial | Native look and feel, but paid and the public repo is stale. **Reject.** |
| **Unistyles 3** | 3.9.0 | 3.0k; very active | MIT | StyleSheet + C++ (same authors as uniwind) | n/a (alternative to uniwind) | Excellent performance, but not Tailwind. Don't mix it with uniwind. |
| **uniwind** (engine) | 1.14.1 (2026-12-07) | 1.8k; very active | MIT (Pro is a commercial seat license) | Tailwind v4, CSS-first theme | n/a | Peers: RN ≥ 0.81, React ≥ 19, `tailwindcss` ≥ 4. Pro adds a C++ engine, zero re-render theme switches, Reanimated className animations and native insets. The free version is enough for us. |
| NativeWind | 4.2.7 (v5 in preview) | 8.1k | MIT | Tailwind v3 (v4 for NW5) | n/a | Use uniwind instead, to match the sibling. |

### 2.2 Pick

**Use uniwind (free) with react-native-reusables components in `src/components/ui`,** themed with a "bunny" token set (soft pastel palette, large radii, rounded font, playful spacing) in `global.css`.

Reasons:
- Same architecture as the sibling project, so the team, the agents' learned patterns and copy-pasted components carry over.
- We own the code, which makes a consistent "cute" style easy: one place for radius, colour and shadow variants via `cva`/`tailwind-variants`.
- `@rn-primitives` gives accessible behaviour (roles, `accessibilityState`, focus trapping in dialogs).
- MIT, so no lock-in.

Runner-up: **HeroUI Native**, if we want polished, pre-animated components (BottomSheet, Slider for goal setting, InputOTP for email codes) without building them. It is uniwind-native and supports SDK 58 explicitly. **Don't mix the two systems** in one app, or tokens and interaction feel will drift. If we need a component reusables lacks (Slider, BottomSheet), wrap a focused lib instead: `@gorhom/bottom-sheet` 5 or `@expo/ui` (native SwiftUI/Compose controls, bundled in SDK 58), styled through our tokens.

Keep **sonner-native** (0.27.0, MIT; last publish 2026-08, so check on Reanimated 4.8) for toasts, and **lucide-react-native** (1.88.0, ISC) for icons, plus a few custom bunny SVG icons via `react-native-svg`.

Accessibility checklist for the design system:
- Minimum touch target 44×44 pt / 48 dp.
- Dynamic Type: don't cap `allowFontScaling` and test at 200 %.
- Every colour token pair must reach WCAG AA contrast, and pastels often fail on white. Keep text on a darker "ink" token.
- Respect `useReducedMotion()` in all mascot and wave animations.
- Hydration progress must also be announced as text (`accessibilityValue={{ now, min, max }}`).

---

## 3. Motion and illustration

### 3.1 Libraries

| Library | Version | Stars / activity | License | Best for |
|---|---|---|---|---|
| **Reanimated 4** (+ worklets 0.13/0.14) | 4.8.1 (SDK 58 bundles 4.7.1) | 11.1k; very active | MIT | **CSS transitions and keyframe animations** (`transitionProperty`, `animationName` keyframes) for UI micro-interactions: button squish, card enter, streak badge pop. Plus shared values and gestures for anything interactive. SVG animation support is on by default since 4.4. New Architecture only. |
| **Moti** | 0.30.0 (published 2025-01); repo last pushed 2025-03 | 4.5k; **stale** | MIT | **Skip.** Built for Reanimated 3, with no confirmed Reanimated 4 support. Reanimated 4's CSS API covers the same use cases. |
| **React Native Skia** | 2.14.0 (bundled in SDK 58) | 8.8k; very active | MIT | **Liquid-filling cup**: clip path in the cup shape, a wave path or `RuntimeShader` (SkSL) driven by a Reanimated clock and a `fill` shared value, plus a gradient and bubbles. Runs on the UI thread at 60/120 fps. References: `react-native-liquid-gauge` (Skia + Reanimated + d3) and "Wave Scrawler" (shader). |
| **Rive**: `@rive-app/react-native` (new Nitro runtime) | 0.5.20 (2026-11-26) | rive-nitro-react-native 161 stars, active | MIT runtime | **Bunny mascot.** State machine plus **data binding** (e.g. `progress` 0–1, `mood` enum, `drink` trigger) gives an interactive character in one small `.riv` file. Needs `react-native-nitro-modules` ≥ 0.36.2 on RN 0.87+ (latest 0.37.2), Xcode 16.4+ and JDK 17. Pre-1.0 API. The legacy `rive-react-native` (9.8.6) is in maintenance, so don't start on it. |
| **Lottie**: `lottie-react-native` | 7.5.1 (8.0.0-rc.0 in progress) | 17.2k; active | Apache-2.0 | One-shot, non-interactive animations: goal-reached confetti, empty states, onboarding. Huge free asset library. Supports `.lottie` (dotLottie) and plain JSON. |
| `@lottiefiles/dotlottie-react-native` | 0.13.0 | vendor | MIT | Alternative dotLottie player with theming and state machines. Pre-1.0. Use only if we need dotLottie state machines. |

### 3.2 Pick

- **Mascot: Rive** (`@rive-app/react-native`). One `.riv` holds idle (blink, ear twitch), drinking, happy at 50 % and 100 %, sleepy at night, and a gentle "thirsty" pout, all driven by data binding from app state. That's much smaller and more expressive than several Lottie files.
  - Fallback if the Nitro runtime causes trouble: static SVG bunny poses animated with Reanimated 4 CSS keyframes (bounce, ear wiggle). Cheap, robust, and also works on web.
  - Licensing note: the Rive Free plan exports `.riv` **with a Rive splash screen**. Shipping without the splash needs a paid plan, and the editor is desktop-only (macOS/Windows), so it doesn't run on Linux.
- **Liquid cup: Skia.** A `<Canvas>` with a clip group for the cup outline, an animated wave path (`Skia.Path` rebuilt in `useDerivedValue` from `sin(x*k + t)`), and `withSpring` on fill level when a drink is logged. Add 2–3 rising bubble circles. Pair with `expo-haptics` (`impactAsync(Light)` per sip, `notificationAsync(Success)` at goal).
- **UI motion: Reanimated 4 CSS transitions and animations**, plus `LayoutAnimation`-style `entering`/`exiting` for list items.
- **Celebrations: Lottie** (confetti and hearts).

### 3.3 Free bunny assets (licenses)

- **Rive Community** (all listed as **CC BY**, so attribution is required and remixing allowed): *Good Bunny* and *Space Bunny* (MisterBeardo), *My little bunny* (Dimby; itself a remix), *Bunny emoji* (cathy._.linlin), *Animated Login Bunny Character* (trong.phanduc34), *Drag a Bunny* (jeffamcavoy), *Babbuu*, *Simon the rabbit* (delsotano). Good starting rigs to remix into our own character. Record each author and link in `docs/licenses/ASSETS.md` and show credits in the app's About screen.
- **LottieFiles free animations** use the **Lottie Simple License**: free commercial use in apps, no attribution required according to the LottieFiles help centre, but you can't resell assets standalone. Check each animation page, since terms vary by creator.
- Recommendation: use community assets for **prototyping**, then commission or design an **original bunny** (brand IP, consistent style, no CC BY attribution debt). The Rive editor (desktop) and the LottieFiles Creator MCP can speed up iteration.

---

## 4. Platform features

| Need | Library | Version | Status / notes | Pick |
|---|---|---|---|---|
| Haptics | `expo-haptics` | 58.0.8 | Stable. | Yes |
| Widgets (iOS + Android) | **`expo-widgets`** | 58.0.31 | SDK 58 **adds Android** (opt-in `enableAndroid`, Jetpack Compose subset through `@expo/ui`, own Hermes runtime, Material You colours). iOS uses SwiftUI via `@expo/ui`, with an App Group config generated. You can't use regular RN `View`/`Text` inside widgets. | **Pick.** One official API for both platforms. A good fit for a "glasses today + bunny + quick +250 ml" widget. |
| Android widgets (alt) | `react-native-android-widget` | 0.26.1 (2026-12-04) | Mature, with its own Expo config plugin and its own widget primitives (`FlexWidget`, `TextWidget`) plus a headless task handler. | Fallback if expo-widgets Android is too limited. |
| iOS extra targets | `@bacons/apple-targets` | 5.0.0 (2026-07) | 1.4k stars. Labelled "experimental, not an official Expo workflow", but widely used. Generates Xcode targets from `targets/*/expo-target.config.js`, with Swift sources outside `ios/`. | **Use for the Apple Watch app** (and App Intents/Controls if needed). |
| Android Health Connect | `react-native-health-connect` | **5.0.0** (npm 2026-12-03; GitHub release notes still at 4.1.3) | 426 stars; active. The Expo config plugin now ships **inside** the package (the `expo-health-connect` package is deprecated). minSdk 26. Uses `HydrationRecord` (`READ_HYDRATION`/`WRITE_HYDRATION`). Needs a dev build. | **Pick.** Check the 5.0 breaking changes before installing. |
| Apple HealthKit | `@kingstinct/react-native-healthkit` | 16.2.0 (2026-10-12) | 722 stars; active. Nitro-based, TypeScript-first, has a config plugin. `saveQuantitySample('HKQuantityTypeIdentifierDietaryWater', 'mL', value)`. Needs `react-native-nitro-modules`. | **Pick.** |
| (HealthKit alt) | `react-native-health` | 1.19.0 (2024-10) | Stale. | Reject |
| Notifications | `expo-notifications` | 58.1.11 | Local scheduling: use `DAILY` and `WEEKLY` repeating triggers (one slot each). iOS keeps only **64 pending** requests per app, so never schedule a separate notification per day. Use smart reminders: reschedule on app open, background task, or after each drink log. Android 13+ needs the `POST_NOTIFICATIONS` runtime permission, and exact alarms need `SCHEDULE_EXACT_ALARM`. Avoid exact alarms and use inexact daily triggers. | **Pick.** Plus `expo-background-task` 58.0.14 for daily rescheduling. |
| Secure token storage | `expo-secure-store` | 58.0.3 | Used by Better Auth's `expoClient`. | Yes |

### 4.1 Local-first storage and sync

| Option | Version | Activity | Fit |
|---|---|---|---|
| **expo-sqlite + Drizzle ORM** | expo-sqlite 58.0.18, drizzle-orm 0.45.4 (1.0 in beta), drizzle-kit 0.31.11 | Both very active (Drizzle 36.6k stars) | **Pick.** Typed schema shared with the backend, migrations bundled via `drizzle-kit` (`driver: 'expo'`), and `useLiveQuery` for reactive UI. SQLite is also easy to mirror on the watch side. |
| TinyBase 10 | 10.1.0 | 5.2k; active | Good reactive store with CRDT `MergeableStore` and WebSocket synchronizers. More machinery than needed, and its sync protocol is proprietary to TinyBase. |
| Legend-State | latest tag is still **2.1.15** (2024); v3 is `beta`/`next` | 4.2k | v3 sync plugins are nice, but v3 has been beta for a long time. Avoid for a core dependency. |
| WatermelonDB | 0.28.0 (2025-04) | 11.8k; slow | Proven pull/push sync protocol (worth copying its **design**), but the library is slow-moving and adds a native build. Reject. |
| PowerSync | `@powersync/react-native` 2.4.3 | active | Excellent, but needs a PowerSync service (self-hostable) plus Postgres replication. Overkill for one-user data. |
| `react-native-mmkv` | 4.3.2 | active | Only for small key–value preferences (theme, onboarding flag). |

**Sync strategy** (one user, few devices; conflicts are rare and low-stakes):

- Every synced table has `id` (UUIDv7, generated on the client), `user_id`, `updated_at` (ms, set by the writer), `deleted_at` (tombstone), `server_version` (monotonic `bigint` assigned by the server per write), and optionally `device_id`.
- Drink entries are **mostly append-only** (create and delete), so conflicts are almost impossible. Settings (daily goal, reminder schedule, cup sizes) use **last-write-wins per row** by `updated_at`. The server breaks ties by `device_id`.
- **Push**: `POST /sync/push { changes: [...] }`. The server upserts a row only if `incoming.updated_at > stored.updated_at`. Each accepted row gets a new `server_version`.
- **Pull**: `GET /sync/pull?since=<server_version>` returns changed rows (including tombstones) and the new cursor. This follows the WatermelonDB-style protocol.
- Client loop: on app foreground, after each local write (debounced), on network reconnect, and from a background task.
- Store an **outbox** (pending change IDs) locally so writes made offline are never lost.
- **Tombstones** are kept for at least 90 days. Clients whose cursor is older than the purge horizon do a full resync.
- Daily totals are **derived** (`SUM` per local day using the entry's stored `tz_offset`), never synced as counters. That avoids double counting across phone and watch.
- Use TanStack Query (5.108.6) only for server-only data (profile, stats). The local DB is the source of truth for drinks.

---

## 5. Smartwatch apps

### 5.1 Options

| Approach | Wear OS | Apple Watch |
|---|---|---|
| **Native UI in the same repo, generated into native projects by a config plugin** | A `:wear` Gradle module (Kotlin + Compose for Wear OS), added to `settings.gradle` by our own config plugin so it survives `expo prebuild --clean`. Same `applicationId` as the phone app (needed for Data Layer pairing). A team that shipped this in 2026 (Arvo) notes that the Compose compiler plugin must go in the **root** `build.gradle`. | `@bacons/apple-targets` `targets/watch/` (SwiftUI). Sources live outside `ios/` and are regenerated on prebuild. |
| **Phone ↔ watch messaging** | Wearable Data Layer: `DataClient` (state, e.g. today's total and goal) plus `MessageClient` (events). Phone side: a small Expo module we write (the `expo-module` skill helps). Third-party options: `expo-wearable-messaging` 1.0.2 (2026-05; one module for Wear OS and WatchConnectivity, low adoption) and `react-native-wear-connectivity` 0.1.17 (2025-10; bare RN). | `react-native-watch-connectivity` **3.0.1** (2026-11-21; 787 stars; typed `WatchError`, reliable application context, iOS 15.1+). Use `updateApplicationContext` for state and `transferUserInfo` for queued drink logs. |
| **Standalone watch app talking directly to the backend** | Supported (Wear OS has its own network). Mark it non-standalone if it needs the phone. | Supported on watchOS (URLSession over Wi‑Fi/LTE). |
| React Native on the watch | Technically possible on Wear OS, but poor UX and performance. Not recommended. | Not supported by RN (only the experimental `react-native-watchos` project). Reject. |

### 5.2 Recommended architecture

1. **Watch apps are small native apps**: Compose for Wear OS and SwiftUI. Screens: today's ring plus a bunny face, quick-add buttons (+150/+250/+500 ml), and an undo. Add a **complication or tile** later.
2. **Primary channel: phone relay.** The watch sends `drink.logged` events through Data Layer or WatchConnectivity. The phone writes them to SQLite, and the normal sync loop pushes them to the backend. The phone pushes `{todayTotal, goal, mood}` back as application context.
3. **Secondary channel: direct backend sync.** When the phone is unreachable, the watch POSTs to `/sync/push` with a token. Get the token either:
   - from the phone at pairing (a Better Auth **bearer**/session token sent over the encrypted Data Layer or WatchConnectivity channel and stored in Keystore or Keychain), or
   - through the Better Auth **Device Authorization** plugin (RFC 8628): the watch shows a short code and the user approves it on the phone.

   Both channels use the same idempotent entry IDs (UUIDv7 generated on the watch), so duplicates are harmless.
4. Keep one JSON message envelope (`{type, id, payload, sentAt}`), documented in `packages/shared`, for both platforms.

### 5.3 What Linux CI can realistically do (no macOS, and no KVM in this sandbox)

| Task | Linux CI | Notes |
|---|---|---|
| TypeScript typecheck, lint, Jest unit and component tests, backend tests | ✅ | Everything JS. |
| `expo export -p web` + Playwright smoke and visual tests | ✅ | Headless Chromium. |
| `expo prebuild -p android` + `./gradlew :app:assembleDebug` / `:wear:assembleDebug` | ✅ | Needs JDK 17+ and the Android SDK. No emulator needed. |
| Wear OS unit tests, Robolectric, Compose screenshot tests (Roborazzi or Paparazzi) | ✅ | Run on the JVM without an emulator. Best way to test the watch UI on Linux. |
| Android emulator + Maestro | ⚠️ | Needs **KVM**. GitHub-hosted `ubuntu-latest` runners have KVM (add the udev rule, then `reactivecircus/android-emulator-runner`). **This sandbox has no `/dev/kvm`**, so the emulator would fall back to software rendering, 10–20× slower: not practical. |
| `expo prebuild -p ios` (generates the Xcode project, including the watch target) | ✅ (generation only) | Useful to validate config plugins. |
| Building and testing iOS or watchOS (`xcodebuild`), Swift compile of the SwiftUI watch app | ❌ | Needs macOS and Xcode. Use **EAS Build** (macOS workers build every target from `@bacons/apple-targets`), GitHub `macos-*` runners, or EAS Workflows `maestro` jobs (alpha) on the iOS Simulator. |
| Pure-Swift shared logic (message envelope codec, sync models) | ✅ (partial) | Put it in a Swift Package without UIKit/SwiftUI/WatchKit imports and run `swift test` with the Swift toolchain on Linux. SwiftLint also runs on Linux. |
| Remote device sessions | ⚠️ | **Expo Simulators** (`eas simulator`, limited-access preview) gives agents remote iOS Simulator and Android Emulator sessions. Worth requesting access. |

Realistic plan: in Linux CI, build and test everything except Apple binaries. Run a **weekly or per-release EAS Build** for iOS and watchOS, and do a manual TestFlight check on real hardware. Do manual watch testing on physical devices (Wear OS emulators need KVM, and watchOS needs a Mac).

---

## 6. Backend (Dokploy)

### 6.1 Auth

| Option | Version | Activity | License | Verdict |
|---|---|---|---|---|
| **Better Auth** | `better-auth` 1.7.30 (2026-12-07; 1.8 in beta) | 31k stars; daily releases | MIT | **Pick.** Self-hosted, framework-agnostic, mounts in Hono (`app.on(['GET','POST'], '/api/auth/*', c => auth.handler(c.req.raw))`), with an official Drizzle adapter (`@better-auth/drizzle-adapter` 1.7.30; SQLite/Postgres) and plugins for email OTP, magic link, Apple/Google sign-in, **bearer**, **device authorization**, rate limits and 2FA. |
| `@better-auth/expo` | 1.7.30 (released together with core) | same | MIT | **Production-ready.** Server: `plugins: [expo()]`, `trustedOrigins: ['bunnysip://']`. Client: `expoClient({ scheme, storagePrefix, storage: SecureStore })` with `createAuthClient` from `better-auth/react`. Session cached in SecureStore. For our own API calls: `headers: { Cookie: authClient.getCookie() }, credentials: 'omit'`. Needs `expo-secure-store` and `expo-network` (plus `expo-linking`, `expo-web-browser` and `expo-constants` for social sign-in). Known pitfall: SecureStore key characters. Keep `storagePrefix` alphanumeric. Note: 1.7 changed account schema and OAuth-provider details. Start on 1.7.x and use `npx auth upgrade` to bump all `@better-auth/*` packages together. |
| Lucia | v3 deprecated (March 2025) | n/a | MIT | Now a learning resource only. Its successors are DIY with `@oslojs/*` and `arctic` (3.7.0, OAuth clients). Too much hand-rolled security code for us. Reject. |
| Supabase-style (Supabase Auth/GoTrue, Pocketbase) | n/a | active | Apache/MIT | A separate service to run and secure on Dokploy, and it duplicates Hono. Reject for this scope. |

Recommended auth flows:
- Email OTP or magic link (low friction, no password).
- **Sign in with Apple** (required on iOS if we offer any other social login) and Google.
- Anonymous or local-only mode first, with an account created later to enable sync. Better Auth has an `anonymous` plugin with account linking.

### 6.2 API stack

- **Hono** 4.13.23 (33k stars; v5 in RC, so stay on 4.x) with `@hono/node-server` 2.1.11 on **Node 24 LTS** using native type stripping. Use `erasableSyntaxOnly: true` and `verbatimModuleSyntax` in tsconfig, avoid enums and namespaces, use `.ts` import extensions, and run `tsc --noEmit` in CI (the type stripper does no type checking).
- Validation: `zod` 4.6.7 + `@hono/zod-validator` 0.9.1. Optional OpenAPI: `hono-openapi` 1.6.0. Share the zod schemas with the app via the `hc` RPC client and a `packages/shared` workspace.
- **Database pick: PostgreSQL (Dokploy-managed database service)** with Drizzle (`postgres` driver 4.2.0 or `pg`). Reasons:
  - Dokploy has built-in Postgres with scheduled S3 backups.
  - It works cleanly with Swarm rolling updates. Two app containers briefly overlapping during a zero-downtime deploy is safe with Postgres but risky with a single SQLite file on a shared volume.
  - Better Auth supports it first-class.
- Alternative: **SQLite** (`better-sqlite3` 13.2.0 or `node:sqlite`) on a Dokploy volume with WAL. Simplest and cheapest, and fine for a hobby-scale app, **but** set Swarm `UpdateConfig.Order = "stop-first"` (accept a ~1–3 s blip) and back up with `sqlite3 .backup` or Litestream. libSQL/Turso (`@libsql/client` 0.18.0) only if we want a hosted edge replica. Not needed.
- Tests use **PGlite** (`@electric-sql/pglite` 0.6.2, Apache-2.0): in-process Postgres with no Docker, which fits Linux CI and this sandbox (the drizzle `pglite` driver runs the same migrations).

### 6.3 Dokploy deployment (Dokploy v0.31.8, 38.9k stars)

- **Build type: Dockerfile** (explicit, reproducible, and works with Node 24 type stripping: no build step, just `node src/index.ts`). Dokploy also offers Nixpacks (default, reported to be in maintenance mode), **Railpack** (Nixpacks' successor), Heroku/Paketo buildpacks and Static. Use Docker Compose only if we want app plus DB in one stack. Prefer the separate Dokploy-managed Postgres service so backups are handled by Dokploy.
- Dockerfile sketch (multi-stage):
  1. `node:24-slim` + `corepack enable` + `pnpm fetch && pnpm install --prod --frozen-lockfile --filter server...`
  2. Copy `src`.
  3. `USER node`, `ENV NODE_ENV=production`, `EXPOSE 3000`, `HEALTHCHECK` (or Swarm health check, below).
  4. `CMD ["node", "src/index.ts"]`. Run Drizzle migrations at startup (`migrate()` before `serve()`) or as a Dokploy pre-deploy command.
- **Health check plus zero-downtime**: expose `GET /health` (checks the DB with `SELECT 1`). In Dokploy, open the app's **Advanced → Cluster settings → Swarm settings → Health Check** and add:
  ```json
  { "Test": ["CMD", "curl", "-f", "http://localhost:3000/health"], "Interval": 30000000000, "Timeout": 10000000000, "StartPeriod": 30000000000, "Retries": 3 }
  ```
  Durations are in nanoseconds. `curl` must exist in the image, or use `["CMD","node","-e","fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]` to avoid installing curl.
- **Volumes**: Advanced → Mounts (only needed for SQLite or uploads), e.g. a volume mounted at `/data`. For Postgres, use the Dokploy database service with **Backups → S3 destination**.
- **Domains and TLS**: Dokploy's Traefik with Let's Encrypt. Set `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `DATABASE_URL` and `TRUSTED_ORIGINS` as Dokploy environment variables, never in git.
- **Deploys**: GitHub auto-deploy webhook on `main`, or build the image in CI and push to GHCR, with Dokploy deploying from the registry (faster, and the same artifact was tested).
- Hardening: rate-limit `/api/auth/*` (Better Auth has built-in rate limiting), add CORS limited to the web origin (native apps send no Origin), secure headers via `hono/secure-headers`, and limit body size on `/sync/push`.

---

## 7. Testing

| Layer | Tool | Version | Pick and notes |
|---|---|---|---|
| Unit and component (app) | **jest-expo** + **@testing-library/react-native** | jest-expo 58.0.16, jest 30.5.2, RNTL **14.1.1** | **Pick.** RNTL v14 needs React 19 and RN 0.78+. `render`, `fireEvent`, `act` and `renderHook` are **async**, and it moved off react-test-renderer to the new Test Renderer. Use the `jest-expo` preset, and mock Skia, Rive and Reanimated with their official jest mocks. Test pure logic (sync merge, daily totals, timezone handling) with plain Jest. |
| E2E (mobile) | **Maestro** | CLI 2.13.0 (2026-11-27); 16.6k stars | **Pick**, but **needs a device**. An Android emulator needs **KVM**: it runs on GitHub-hosted Ubuntu runners (KVM enabled) but **not in this sandbox**. Alternatives: **EAS Workflows `type: maestro`** jobs (alpha; Android emulator and iOS simulator on EAS infra), or Maestro Cloud. **Maestro web (beta, Chromium)** can run the same YAML style against the web export without KVM. Good for smoke flows. |
| Visual smoke (web) | **Playwright** | @playwright/test 1.65.2 | **Pick** as the agent-friendly, KVM-free check: `npx expo export -p web`, serve `dist/`, then run Playwright `toHaveScreenshot()` on key screens (home, cup at 0/50/100 %, settings) at a phone viewport. Freeze animations (`reducedMotion: 'reduce'`, mask Rive/Skia canvases or render static poses in a test mode). Generate baselines only in CI (Linux), so fonts match. Skia on web needs CanvasKit (`LoadSkiaWeb`), and Rive on web has its own runtime. Keep a `Platform.OS === 'web'` fallback (SVG bunny) so the web smoke test stays reliable. Native-only modules (HealthKit, Health Connect, widgets, watch) must be platform-guarded. |
| Backend | **Vitest** (or `node:test`) | vitest 5.1.2 | **Pick Vitest.** Fast, good DX, same expect API as Jest. Use `app.request()` from Hono for in-process HTTP tests and PGlite for the DB. `node:test` is a fine zero-dependency alternative and runs `.ts` natively on Node 24, but has weaker mocking, snapshots and watch. Test sync edge cases: LWW ties, tombstone resurrection, cursor beyond the purge horizon, idempotent re-push. |
| Wear OS | JUnit + Robolectric + Roborazzi/Paparazzi | n/a | Compose screenshot tests on the JVM in Linux CI. |
| watchOS | XCTest via EAS or macOS runner | n/a | Not on Linux. Pure-Swift package tests can run on Linux. |
| Static | `tsc --noEmit` (TypeScript 7.0.2 is the native/Go compiler; check tooling compatibility, or pin 5.9/6.x if typescript-eslint lags), ESLint (`eslint-config-expo`), `expo-doctor` | n/a | Every PR. |

---

## Recommended stack

| Area | Pick | Version (2026-12-07) | License | Why |
|---|---|---|---|---|
| App framework | Expo SDK 58 + expo-router | expo 58.1.1, expo-router 58.0.34, RN 0.88, React 19.3 | MIT | Baseline |
| Styling | **uniwind** (free) + Tailwind v4 | 1.14.1 | MIT | Same as the sibling project; fastest Tailwind for RN |
| Components | **react-native-reusables** (copied into `src/components/ui`) on `@rn-primitives` | CLI 0.7.1, primitives 1.5.x | MIT | Owned, consistent, accessible, matches the sibling |
| (Runner-up) | HeroUI Native | 1.1.2 | Apache-2.0 | If we want pre-animated components; don't mix with reusables |
| Toasts / icons | sonner-native / lucide-react-native | 0.27.0 / 1.88.0 | MIT / ISC | Same as the sibling project |
| UI motion | Reanimated 4 CSS transitions and keyframes | 4.7.x (SDK-bundled) | MIT | Built in, declarative |
| Liquid cup | @shopify/react-native-skia | 2.14.0 | MIT | Shader or path wave on the UI thread |
| Mascot | **Rive** `@rive-app/react-native` (Nitro) | 0.5.20 | MIT (runtime) | State machine plus data binding; one small file |
| Celebrations | lottie-react-native | 7.5.x | Apache-2.0 | Free asset ecosystem |
| Haptics | expo-haptics | 58.0.8 | MIT | |
| Widgets | **expo-widgets** (iOS + Android) | 58.0.31 | MIT | Official; Android added in SDK 58 |
| Health | react-native-health-connect / @kingstinct/react-native-healthkit | 5.0.0 / 16.2.0 | MIT | Maintained, with Expo config plugins |
| Notifications | expo-notifications + expo-background-task | 58.1.11 / 58.0.14 | MIT | Repeating triggers; under 64 pending on iOS |
| Local DB | **expo-sqlite + Drizzle** (`useLiveQuery`) | 58.0.18 / 0.45.4 | MIT / Apache-2.0 | Typed, reactive, schema shared with the server |
| Server state | TanStack Query | 5.108.6 | MIT | Same as the sibling project |
| Sync | Custom pull/push, LWW per row, tombstones, server_version cursor | n/a | n/a | Simple, testable, fits one-user data |
| Wear OS | Native Kotlin + Compose for Wear OS `:wear` module (via a config plugin) + Data Layer | n/a | Apache-2.0 (AndroidX) | Only realistic path |
| Apple Watch | SwiftUI target via **@bacons/apple-targets** + **react-native-watch-connectivity** | 5.0.0 / 3.0.1 | MIT | Only realistic path |
| Backend | **Hono** on Node 24 (type stripping) + `@hono/node-server` | 4.13.23 / 2.1.11 | MIT | Same as the sibling project |
| Auth | **Better Auth** + `@better-auth/expo` (+ bearer and device-authorization plugins for watches) | 1.7.30 | MIT | Self-hosted, Expo-native |
| DB (server) | **PostgreSQL** (Dokploy-managed) + Drizzle; PGlite in tests | drizzle 0.45.4, pglite 0.6.2 | MIT/Apache | Safe with rolling deploys, with backups |
| Deploy | Dokploy, **Dockerfile** build, Swarm health check, Traefik TLS | Dokploy 0.31.8 | Apache-2.0 | Zero downtime |
| App tests | jest-expo + RNTL v14 | 58.0.16 / 14.1.1 | MIT | |
| E2E | Maestro (GitHub-hosted KVM runners or EAS Workflows) + Maestro web smoke | 2.13.0 | Apache-2.0 | |
| Visual smoke | Playwright on `expo export -p web` | 1.65.2 | Apache-2.0 | Works without KVM or macOS |
| Backend tests | Vitest + Hono `app.request` + PGlite | 5.1.2 | MIT | |
| Agent tooling | Expo plugin, Context7, SWM skills, Callstack RN best practices, frontend-design, Playwright MCP, RNTL skill, OWASP mobile-code-review, Trail of Bits (selective) | see §1 | mixed | |

---

## Install commands

> Run from the repo root. `npx expo install` picks the SDK-58-compatible versions. Native modules need a **development build** (`npx expo run:android` / EAS), not Expo Go.

### Claude Code tooling

```bash
# Plugins (official marketplace)
claude plugin install expo@claude-plugins-official
claude plugin install context7@claude-plugins-official
claude plugin install frontend-design@claude-plugins-official
claude plugin install playwright@claude-plugins-official

# Third-party marketplaces (inside Claude Code)
/plugin marketplace add software-mansion-labs/skills
/plugin install skills@swmansion
/plugin marketplace add callstackincubator/agent-skills
/plugin install react-native-best-practices@callstack-agent-skills
/plugin marketplace add trailofbits/skills        # then pick plugins in /plugin

# Vendored skills (commit .agents/skills and .claude/skills after review)
npx skills@latest add callstack/react-native-testing-library --skill react-native-testing --agent claude-code
npx skills@latest add OWASP/secure-agent-playbook --skill mobile-code-review --agent claude-code
# optional
npx skills@latest add vercel-labs/agent-skills --skill vercel-react-native-skills --agent claude-code
npx skills@latest add remotion-dev/skills --agent claude-code
npx skills@latest add nextlevelbuilder/ui-ux-pro-max-skill --agent claude-code

# MCP servers not covered by plugins (project scope → .mcp.json)
claude mcp add --scope project --transport http expo https://mcp.expo.dev/mcp          # skip if the expo plugin is enabled
claude mcp add --scope project dokploy -- npx -y @dokploy/mcp@latest                  # needs DOKPLOY_URL / DOKPLOY_API_KEY env
claude mcp add --scope user --transport http creator-mcp https://creator.mcp.lottiefiles.com/mcp   # optional
```

### App (Expo)

```bash
npx create-expo-app@latest apps/mobile --template default@sdk-58

# styling + UI
npx expo install uniwind tailwindcss tailwind-merge class-variance-authority clsx
npx @react-native-reusables/cli@latest init       # choose Uniwind; then add components:
npx @react-native-reusables/cli@latest add button card text progress dialog switch tabs
npx expo install sonner-native lucide-react-native react-native-svg

# motion
npx expo install react-native-reanimated react-native-worklets react-native-gesture-handler
npx expo install @shopify/react-native-skia lottie-react-native
npx expo install @rive-app/react-native react-native-nitro-modules

# platform features
npx expo install expo-haptics expo-notifications expo-background-task expo-task-manager
npx expo install expo-widgets @expo/ui
npx expo install react-native-health-connect expo-build-properties      # Android (minSdk 26)
npx expo install @kingstinct/react-native-healthkit                     # iOS
npx expo install @bacons/apple-targets react-native-watch-connectivity  # Apple Watch
npx expo install expo-dev-client

# data + auth
npx expo install expo-sqlite expo-secure-store expo-network expo-linking expo-web-browser expo-constants
npm i drizzle-orm @tanstack/react-query better-auth @better-auth/expo zod
npm i -D drizzle-kit babel-plugin-inline-import

# tests
npx expo install jest-expo jest @testing-library/react-native -- --save-dev
npm i -D @playwright/test && npx playwright install --with-deps chromium
curl -fsSL "https://get.maestro.mobile.dev" | bash      # Maestro CLI (needs Java 17)
```

### Server (Hono on Node 24)

```bash
mkdir -p apps/server && cd apps/server && npm init -y
npm i hono @hono/node-server @hono/zod-validator zod better-auth @better-auth/drizzle-adapter drizzle-orm postgres
npm i -D drizzle-kit typescript @types/node vitest @electric-sql/pglite
# run (Node 24, native type stripping):  node --watch src/index.ts
# migrations:                            npx drizzle-kit generate && npx drizzle-kit migrate
# Better Auth schema:                    npx auth generate   (CLI package is `auth`; use `npx auth upgrade` to bump all @better-auth/* together)
```

### Wear OS / watchOS (native)

```bash
# Wear OS: :wear module (Kotlin + Compose for Wear OS) added by a local config plugin, e.g. plugins/with-wear-module.js
npx expo prebuild -p android --clean && (cd android && ./gradlew :wear:assembleDebug :wear:testDebugUnitTest)
# Apple Watch target (generated; build on macOS/EAS only)
npx create-target watch            # from @bacons/apple-targets → targets/watch/
npx expo prebuild -p ios --clean
eas build -p ios --profile preview
```

---

## Risks and open questions

1. **`@rive-app/react-native` is pre-1.0** and needs Nitro. Shipping without the splash screen needs a paid Rive plan, and the Rive editor doesn't run on Linux. Fallback: SVG bunny with Reanimated 4 keyframes.
2. **`react-native-health-connect` 5.0.0** was published four days ago with no changelog on GitHub yet. Review it before adopting, or pin 4.1.3.
3. **expo-widgets on Android** is new in SDK 58 and supports only a Compose subset. Prototype early. Fallback: `react-native-android-widget`.
4. **`@bacons/apple-targets`** is officially "experimental". The watch app can only be built and tested on macOS or EAS. Budget for EAS Build minutes or a macOS runner.
5. **react-native-reusables CLI** publishes rarely (last in 2026-03). That's acceptable because the code is copied in, but check uniwind compatibility after uniwind upgrades.
6. **Maestro in this sandbox** is not possible (no KVM). Use GitHub-hosted runners or EAS Workflows. Playwright web smoke tests are the agent-runnable gate.
7. **TypeScript 7** is now `latest`. Check that `typescript-eslint`, Expo tooling and Drizzle types support it, or pin the previous major.
8. Asset licensing: CC BY Rive community files need attribution. Prefer an original bunny for brand IP.

## Sources (selection)

- Expo SDK 58: https://expo.dev/changelog/sdk-58 · Expo skills: https://github.com/expo/skills, https://docs.expo.dev/skills/ · Expo MCP: https://docs.expo.dev/eas/ai/mcp · Expo Simulators: https://docs.expo.dev/eas/simulators/introduction/ · expo-widgets: https://docs.expo.dev/versions/v58.0.0/sdk/widgets/ · EAS Maestro: https://docs.expo.dev/eas/workflows/examples/e2e-tests/ · Local-first guide: https://docs.expo.dev/guides/local-first/
- Context7: https://github.com/upstash/context7 · SWM skills: https://github.com/software-mansion-labs/skills · Callstack: https://callstack.com/blog/announcing-react-native-best-practices-for-ai-agents · Vercel: https://github.com/vercel-labs/agent-skills · Trail of Bits: https://github.com/trailofbits/skills · OWASP: https://owasp.org/secure-agent-playbook/plugins/code-security-skills/plays/mobile-code-review.html · ui-ux-pro-max: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill · Remotion skills: https://www.remotion.dev/docs/ai/skills · mcp-video: https://github.com/kyanitelabs/mcp-video · LottieFiles Creator MCP: https://lottiefiles.com/creator-mcp · Rive MCP: https://rive.app/docs/editor/ai/mcp · Dokploy MCP: https://github.com/Dokploy/mcp
- uniwind: https://docs.uniwind.dev · react-native-reusables: https://reactnativereusables.com · HeroUI Native: https://heroui.com/docs/native/releases · gluestack v5: https://gluestack.io/blogs/gluestack-ui-v5-stable-release · NativewindUI pricing: https://nativewindui.com/pricing
- Reanimated CSS: https://docs.swmansion.com/react-native-reanimated/docs/css-animations/overview · Skia: https://shopify.github.io/react-native-skia/docs/animations/animations · Liquid gauge: https://dev.to/dimaportenko/liquid-gauge-react-native-skia-icn · Rive RN migration: https://rive.app/docs/runtimes/react-native/migration-guide · Rive pricing: https://rive.app/pricing · Lottie license: https://lottiefiles.com/free-animations/licence · Rive bunnies: https://rive.app/community/5002-10122-good-bunny
- Health Connect: https://github.com/matinzd/react-native-health-connect · HealthKit: https://github.com/kingstinct/react-native-healthkit · Watch connectivity 3.0: https://watch-connectivity.github.io/react-native-watch-connectivity/docs/migrating-to-3 · apple-targets: https://github.com/EvanBacon/expo-apple-targets · Wear OS in Expo (Arvo): https://arvo.guru/blog/wear-os-strength-training-gap · iOS 64-notification limit: https://developer.apple.com/forums/thread/811171
- Better Auth Expo: https://better-auth.com/docs/integrations/expo · Device authorization: https://better-auth.com/docs/plugins/device-authorization · Bearer: https://better-auth.com/docs/plugins/bearer · 1.7: https://better-auth.com/blog/1-7 · Lucia: https://lucia-auth.com · Dokploy build types: https://docs.dokploy.com/docs/core/applications/build-type · Dokploy zero downtime: https://docs.dokploy.com/docs/core/applications/zero-downtime
- RNTL v14: https://oss.callstack.com/react-native-testing-library/14.x/docs/start/migration-v14 · Maestro web: https://docs.maestro.dev/get-started/supported-platform/web-browser · GitHub KVM runners: https://github.blog/changelog/2024-04-02-github-actions-hardware-accelerated-android-virtualization-now-available/
