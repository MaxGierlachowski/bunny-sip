# Bunny Sip: UI/UX Rulebook

**Scope:** an Expo/React Native hydration tracker for iOS and Android, with Apple Watch and Wear OS companions.
**Sources:** Apple Human Interface Guidelines (HIG), Material Design 3 and Wear OS design guidance, and Android Health Connect UX guidance. All pages were read on 2026-12-07.
**How to read this:** **MUST** is a hard rule taken from a platform guideline. **SHOULD** is a strong recommendation. Rules tagged *(Bunny Sip default)* are decisions made for this project. They are not platform requirements, but they are designed to stay inside them.

HIG base URL: `https://developer.apple.com/design/human-interface-guidelines/`. Every section below cites the specific page.

---

## 0. Ten rules that win every argument

1. **Content first, bunny second.** The mascot adds feeling. It never takes space from today's progress or the log button. ([branding](https://developer.apple.com/design/human-interface-guidelines/branding))
2. **Logging a drink takes one tap** on phone, watch, widget, complication, tile and notification.
3. **Every tap target is at least 44x44 pt on iOS and 48x48 dp on Android.** On Wear OS the floor is 40x40 dp only where 48 dp is impossible. ([accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility))
4. **Text scales.** Support Dynamic Type up to AX5 on iOS (at least 200 % enlargement) and Android font scale up to 200 %. Never block or cap scaling on body text. ([typography](https://developer.apple.com/design/human-interface-guidelines/typography))
5. **Color is never the only signal.** Goal met, over goal, missed, and chart series all also carry a shape, icon or text.
6. **Motion is optional and brief.** Every animation has a Reduce Motion fallback. Frequent actions such as logging get subtle motion, and the big celebrations are saved for rare moments. ([motion](https://developer.apple.com/design/human-interface-guidelines/motion))
7. **Reminders are respectful.** Ask for permission in context, keep frequency low, honor quiet hours and Focus, stop once the goal is met, and never nag twice about the same thing. ([notifications](https://developer.apple.com/design/human-interface-guidelines/notifications))
8. **Prefer undo to confirmation.** Logging and deleting a drink are undoable and never trigger an alert. ([alerts](https://developer.apple.com/design/human-interface-guidelines/alerts))
9. **Use native components and system behaviors**: tab bars, sheets, pickers, switches, back gestures, dark mode and haptics. The brand lives in the content layer. ([layout](https://developer.apple.com/design/human-interface-guidelines/layout), [color](https://developer.apple.com/design/human-interface-guidelines/color))
10. **Health data stays private and is managed by the system.** Request access only when the person enables sync, and send people to Apple Health or Health Connect to manage it. ([healthkit](https://developer.apple.com/design/human-interface-guidelines/healthkit))

---

## 1. Foundations: numeric rules

### 1.1 Touch targets and spacing
Sources: [accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), [buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [layout](https://developer.apple.com/design/human-interface-guidelines/layout), Android: [Make apps more accessible](https://developer.android.com/guide/topics/ui/accessibility/apps), [Wear OS accessibility](https://developer.android.com/training/wearables/accessibility)

| Rule | iOS | Android | Apple Watch | Wear OS |
|---|---|---|---|---|
| Default / recommended hit target | 44x44 pt | 48x48 dp | 44x44 pt | 48x48 dp |
| Absolute minimum (only for dense secondary UI) | 28x28 pt | none (48 dp is the rule) | 28x28 pt | 40x40 dp |
| Padding around a bezeled control | about 12 pt | 8 dp or more between targets | about 12 pt | about 8 dp |
| Padding around a borderless control or icon | about 24 pt around the visible edges | grow the touch area to 48 dp | n/a | n/a |
| List item minimum height for TalkBack on watch | n/a | n/a | n/a | 32 dp (TalkBack skips smaller items) |

- **MUST:** the hit area can be bigger than the visible glyph. A 24 pt or dp icon still gets a 44 pt or 48 dp target.
- **MUST:** custom buttons always have a pressed state. ([buttons](https://developer.apple.com/design/human-interface-guidelines/buttons))
- **SHOULD:** put primary actions (the log button, quick-add chips) in the bottom half of the phone screen, where thumbs reach them easily. ([designing-for-ios](https://developer.apple.com/design/human-interface-guidelines/designing-for-ios))
- **Spacing grid *(Bunny Sip default)*:** a 4-unit base grid, with 8, 12, 16, 24 and 32 as the common steps. This matches the Material 4 dp increments and fits the iOS standard margins. Screen side margins: 16 pt on iPhone and on compact Android windows, 20 pt or more in wider size classes. Widget margins: 16 pt standard, 11 pt for tight groupings ([widgets](https://developer.apple.com/design/human-interface-guidelines/widgets)).
- **MUST:** respect safe areas: the Dynamic Island, the home indicator and system bars. Android 15 and later enforce edge-to-edge, so draw behind the system bars and pad the content. ([layout](https://developer.apple.com/design/human-interface-guidelines/layout))
- **MUST:** lay out by available space (size classes or window size), not by device type. Do not change functionality when space changes, only how much of it is visible. ([layout](https://developer.apple.com/design/human-interface-guidelines/layout))

### 1.2 Typography and Dynamic Type
Sources: [typography](https://developer.apple.com/design/human-interface-guidelines/typography), [accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), Material 3 type scale (androidx `TypeScaleTokens`)

**Minimum and default sizes (HIG):**

| Platform | Default body | Minimum |
|---|---|---|
| iOS | 17 pt | 11 pt |
| watchOS | 16 pt | 12 pt |
| Widgets (all platforms) | n/a | 11 pt |

**iOS text styles at the default "Large" setting** (size/leading in pt): Large Title 34/41, Title 1 28/34, Title 2 22/28, Title 3 20/25, Headline 17/22 semibold, **Body 17/22**, Callout 16/21, Subhead 15/20, Footnote 13/18, Caption 1 12/16, Caption 2 11/13. At AX5, Body grows to **53 pt**, so the layout must survive that.

**watchOS (41 mm default "Large")**: Large Title 36, Title 1 34, Title 2 28, Title 3 19, Headline and Body 16, Caption 1 15, Caption 2 14, Footnote 1 13, Footnote 2 12. 45/49 mm watches default to xLarge, where Body is 17.

**Material 3 type scale** (size/line height in sp): Display L 57/64, M 45/52, S 36/44; Headline L 32/40, M 28/36, S 24/32; Title L 22/28, M 16/24, S 14/20; **Body L 16/24**, M 14/20, S 12/16; Label L 14/20, M 12/16, S 11/16.

Rules:
- **MUST:** map every text element to a semantic style (Body, Headline and so on) that scales with the system setting. Allow at least **200 %** enlargement on phone and **140 %** on watch. ([accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility))
- **MUST:** a custom brand font must support Dynamic Type, Android font scaling and Bold Text. Use the rounded brand font for headlines, numbers and mascot speech only. Use the system font (SF Pro / Roboto) for body text, captions and settings. ([branding](https://developer.apple.com/design/human-interface-guidelines/branding), [typography](https://developer.apple.com/design/human-interface-guidelines/typography)) A rounded system face (SF Pro Rounded on iOS, SF Compact Rounded in complications) fits the bunny tone with no accessibility cost.
- **MUST:** avoid Ultralight, Thin and Light weights. Use Regular, Medium, Semibold or Bold. Thin "cute" fonts must be set larger than the minimums. ([typography](https://developer.apple.com/design/human-interface-guidelines/typography))
- **MUST:** at accessibility sizes, switch horizontal rows to stacked layouts, reduce columns, wrap text instead of truncating it, and keep the progress number at the top of the screen. ([typography](https://developer.apple.com/design/human-interface-guidelines/typography))
- **SHOULD:** prioritize what grows. The daily total and the log button must scale. Decorative labels such as tab titles do not need to scale aggressively.
- **MUST:** scale meaningful icons with the text size, for example droplet icons in rows. ([typography](https://developer.apple.com/design/human-interface-guidelines/typography))
- **SHOULD:** use at most two typefaces: brand plus system. ([typography](https://developer.apple.com/design/human-interface-guidelines/typography))
- **MUST:** never rasterize text in images. That includes the mascot speech bubbles and widget text. ([widgets](https://developer.apple.com/design/human-interface-guidelines/widgets))

### 1.3 Color, contrast and dark mode
Sources: [color](https://developer.apple.com/design/human-interface-guidelines/color), [dark-mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode), [accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), Android [text contrast](https://developer.android.com/guide/topics/ui/accessibility/apps)

| Element | Minimum contrast |
|---|---|
| Text up to 17 pt (iOS) or under 18 sp (Android) | **4.5:1** |
| Text 18 pt/sp or larger, or bold text (14 sp or larger on Android) | **3:1** |
| Custom small text (HIG target) | aim for **7:1** |
| Non-text UI: progress ring track vs. fill, icons, focus rings | **3:1** (WCAG 1.4.11) |

- **MUST:** check contrast in light mode, dark mode and Increase Contrast. Supply light, dark and high-contrast variants for every custom color. ([color](https://developer.apple.com/design/human-interface-guidelines/color))
- **MUST: pastels are for surfaces, not for text.** A pastel palette (bunny pink, water blue, mint) is fine for backgrounds, fills and illustrations. Text and icons on top of pastels use deep tones that pass 4.5:1.
- **MUST:** follow the system appearance. **Do not add an in-app Light/Dark toggle.** ([dark-mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode)) Android follows the same convention with system dark theme and dynamic color.
- **MUST:** dark mode is not just inverted colors. Use dimmer backgrounds and brighter foregrounds. Soften pure-white illustration backgrounds so they don't glow. ([dark-mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode))
- **MUST:** keep one meaning per color. If the accent color (for example water blue) marks "interactive", don't also use it for static decorative text. ([color](https://developer.apple.com/design/human-interface-guidelines/color))
- **SHOULD:** use the accent color sparingly, for primary actions, the selected tab and status. Put the brand color in the content layer (the water fill, the mascot) and keep tab and toolbar chrome monochrome over colorful content. ([branding](https://developer.apple.com/design/human-interface-guidelines/branding), [color](https://developer.apple.com/design/human-interface-guidelines/color))
- **MUST:** don't hard-code system color values. Use semantic colors (label, secondaryLabel, systemBackground; Material color roles). ([color](https://developer.apple.com/design/human-interface-guidelines/color))
- **SHOULD:** check how colors read across cultures. Red is not universally "bad", so don't paint a missed goal in alarm red. ([color](https://developer.apple.com/design/human-interface-guidelines/color))
- **Watch:** watchOS has no light mode, and Wear OS designs **on black** to save battery and blend the UI into the bezel. Use background color only when it means something, and avoid full-screen color on views that stay onscreen a long time. ([color](https://developer.apple.com/design/human-interface-guidelines/color), [Wear tiles best practices](https://developer.android.com/design/ui/wear/guides/surfaces/tiles/bestpractices))

### 1.4 Corner radii and shape
Sources: [toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars), [materials](https://developer.apple.com/design/human-interface-guidelines/materials), [widgets](https://developer.apple.com/design/human-interface-guidelines/widgets), Material 3 shape tokens

- **MUST:** make radii concentric. An inner element's radius equals the outer radius minus the padding between them. This applies to cards inside sheets, chips inside cards, and content inside widgets (use the system's container-relative shape for widgets). ([toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars), [widgets](https://developer.apple.com/design/human-interface-guidelines/widgets))
- **Material 3 shape scale** (use on Android, and as the default token set on both platforms *(Bunny Sip default)*): Extra-small 4, Small 8, Medium 12, Large 16, Large-increased 20, Extra-large 28, Extra-large-increased 32, Extra-extra-large 48, Full = pill/circle.
- *(Bunny Sip default)* Chips and buttons use the Full (capsule) shape. Cards use 16 to 20. Bottom sheets use a 28 top radius. watchOS inline buttons are always capsules. ([buttons](https://developer.apple.com/design/human-interface-guidelines/buttons))
- **MUST:** don't put Liquid Glass or glass-like effects on content cards. Glass is only for the floating control layer (tab bar, toolbars), and system components already apply it. ([materials](https://developer.apple.com/design/human-interface-guidelines/materials))

### 1.5 Motion durations and springs
Sources: [motion](https://developer.apple.com/design/human-interface-guidelines/motion), [accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), [widgets](https://developer.apple.com/design/human-interface-guidelines/widgets), [live-activities](https://developer.apple.com/design/human-interface-guidelines/live-activities), Material 3 motion tokens (androidx `MotionTokens`, `StandardMotionTokens`, `ExpressiveMotionTokens`)

**Material 3 duration tokens (ms):** Short 50/100/150/200, Medium 250/300/350/400, Long 450/500/550/600, Extra-long 700/800/900/1000.
**Material 3 easing:** Emphasized `cubic-bezier(0.2, 0, 0, 1)`, Emphasized decelerate `(0.05, 0.7, 0.1, 1)`, Emphasized accelerate `(0.3, 0, 0.8, 0.15)`, Standard `(0.2, 0, 0, 1)`.
**Material 3 springs (damping ratio / stiffness):** Standard spatial default 0.9/700, fast 0.9/1400. Expressive spatial default 0.8/380, fast 0.6/800. Effects (opacity, color) 1.0/1600 with no bounce.

Duration budget *(Bunny Sip default, built from the tokens above)*:

| Motion | Duration | Notes |
|---|---|---|
| Press feedback, chip select, toggle | 100–150 ms | Effects spring, no bounce |
| Water level rises after a log, number ticks up | 250–400 ms | Spatial spring, slight bounce (damping ≥ 0.8) |
| Screen or sheet transitions | System default | Use native navigation; don't re-implement |
| Mascot reaction to a log (ear wiggle, small hop) | ≤ 600 ms | Must not block the next tap |
| Daily goal celebration | ≤ 1.5 s, **hard cap 2 s** | Tap anywhere to skip; never blocks input |
| Widget, complication or Live Activity update animation | ≤ 2 s (system maximum) | No animation on Always On |

- **MUST:** motion must be purposeful. Add no animation "for the sake of it". ([motion](https://developer.apple.com/design/human-interface-guidelines/motion))
- **MUST:** keep motion on frequent interactions brief and subtle. Logging is the most frequent action, so its motion is short and quiet. ([motion](https://developer.apple.com/design/human-interface-guidelines/motion))
- **MUST:** motion is cancelable. People never wait for an animation to finish before acting. ([motion](https://developer.apple.com/design/human-interface-guidelines/motion))
- **MUST:** motion follows the gesture. A sheet that slides up is dismissed by sliding down. ([motion](https://developer.apple.com/design/human-interface-guidelines/motion))
- **MUST:** never use motion as the only carrier of information. Pair it with text, haptics or sound. ([motion](https://developer.apple.com/design/human-interface-guidelines/motion))

**Reduce Motion handling (MUST):** when iOS Reduce Motion or Android "Remove animations" is on ([accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)):
- Tighten springs to no bounce (critically damped).
- Replace slides, zooms and hops with cross-fades.
- Turn off confetti, particle effects and looping idle mascot animations. Show a static "happy bunny" pose and the text confirmation instead.
- Don't animate into or out of blurs, and don't animate depth (z-axis scale).
- Keep haptics and text feedback, so the moment still lands.
- Also honor the iOS Auto-Play Animated Images and Dim Flashing Lights settings: no flashing or strobing, ever.

---

## 2. Delight without annoyance (motion, haptics, celebrations)
Sources: [motion](https://developer.apple.com/design/human-interface-guidelines/motion), [playing-haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics), [feedback](https://developer.apple.com/design/human-interface-guidelines/feedback), [sf-symbols](https://developer.apple.com/design/human-interface-guidelines/sf-symbols), [writing](https://developer.apple.com/design/human-interface-guidelines/writing), [inclusion](https://developer.apple.com/design/human-interface-guidelines/inclusion)

### 2.1 The delight ladder *(Bunny Sip default)*
Scale feedback to how important the moment is. The HIG says feedback should "match the significance of the information to the way it's delivered" ([feedback](https://developer.apple.com/design/human-interface-guidelines/feedback)).

| Moment | Frequency | Visual | Haptic (iOS / Android / watch) | Sound |
|---|---|---|---|---|
| Log a drink | Many per day | Water level rises; bunny ear twitch (≤ 600 ms) | Light impact / `CONFIRM` / watch `.success` (short) | None |
| Adjust an amount (picker, stepper, crown) | Continuous | Value updates live | Selection / `CLOCK_TICK` / Digital Crown detents | None |
| 50 % of goal | Once a day | Small bunny smile; no overlay | None | None |
| Daily goal reached | Once a day | Short bunny hop and droplet sparkle (≤ 1.5 s), skippable; plus text "Goal reached: 2.0 L" | Success notification haptic / `CONFIRM` / watch `.success` | Optional, off by default |
| Streak milestone (7, 30, 100 days) | Rare | Full celebration card, dismissed by a button; can be shared | Success | Optional |
| Error (sync failed, invalid amount) | Rare | Inline message near the problem | Error / `REJECT` / watch `.failure` or `.retry` | None |

### 2.2 Haptic rules
- **MUST:** use system haptic patterns only for their documented meanings. "Success" means an action completed, so never play it for neutral events. On watch, never use the `notification` haptic for anything other than a notification. ([playing-haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics))
- **MUST:** be consistent. The same action always gets the same haptic. ([playing-haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics))
- **MUST:** match a haptic's intensity and sharpness to the animation it accompanies. A soft bunny hop gets a soft, rounded haptic, not a sharp click. ([playing-haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics))
- **MUST:** use short, discrete haptics. No long rumbles. ([playing-haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics))
- **MUST:** haptics are optional. Provide a toggle in Settings ("Haptics"), and the app must work fully without them. ([playing-haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics))
- **SHOULD:** prefer native controls (switch, picker, slider), which already play the correct system haptics. ([playing-haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics))
- **MUST:** pair audio cues with haptics and visuals. Feedback must work while silenced, while looking away, and with VoiceOver or TalkBack. ([feedback](https://developer.apple.com/design/human-interface-guidelines/feedback), [accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility))

### 2.3 Celebration rules
- **MUST:** celebrate the daily goal once per day. Don't celebrate again on later logs that day. Don't celebrate every log. ([playing-haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics): "avoid overusing haptics"; [motion](https://developer.apple.com/design/human-interface-guidelines/motion))
- **MUST:** celebrations never steal focus with a modal, alert or full-screen takeover during logging. A milestone card may appear after the log animation finishes, and it dismisses with one tap or swipe. ([modality](https://developer.apple.com/design/human-interface-guidelines/modality))
- **MUST:** no confirmations for routine success. People expect a log to work, so only failures need explicit feedback, plus the rare big moments. ([feedback](https://developer.apple.com/design/human-interface-guidelines/feedback))
- **SHOULD:** use SF Symbol animations (bounce, replace, draw-on) on iOS for small state changes such as droplet fill and checkmarks. They are lightweight and system-consistent. Use them sparingly and with clear intent. ([sf-symbols](https://developer.apple.com/design/human-interface-guidelines/sf-symbols))
- **SHOULD:** keep idle mascot animation subtle (a blink or breath). Stop it after a few seconds, never loop large or oscillating motion, and turn it off with Reduce Motion or Low Power Mode.
- **SHOULD (tone):** the voice is encouraging and positive, with occasional exclamation marks and the odd emoji. ([branding](https://developer.apple.com/design/human-interface-guidelines/branding)) Avoid culture-specific puns or idioms that don't translate, and test humor with users. ([inclusion](https://developer.apple.com/design/human-interface-guidelines/inclusion))
- **MUST NOT:** shame or guilt. No sad, crying or "dehydrated" bunny when someone misses a goal. A missed day is neutral: "New day, fresh start."
- **SHOULD:** surprise occasionally, not constantly. For example, a seasonal bunny outfit on a holiday, or a special widget look on the anniversary of the first log. ([widgets](https://developer.apple.com/design/human-interface-guidelines/widgets))

---

## 3. App structure, navigation and components

### 3.1 Navigation (tab bar / navigation bar)
Sources: [tab-bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars), [toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars), Material 3 navigation bar
- **SHOULD:** use 3 or 4 tabs, each a single-word label with an icon. For example: **Today**, **History**, **Bunny** (rewards and customization), **Settings**. Material's navigation bar allows 3 to 5. Never use a "More" overflow tab. ([tab-bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars))
- **MUST:** tabs are for navigation, not actions. "Log drink" is **not** a tab. It is the primary button on Today, a floating action button on Android, or a toolbar action. ([tab-bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars))
- **MUST:** the tab bar stays visible across sections (except under a modal). Never disable or hide a tab. An empty section explains why it is empty. ([tab-bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars))
- **MUST:** use the native tab bar so iOS applies Liquid Glass and Android applies its Material styling. Keep tab chrome monochrome or neutral over colorful content. ([tab-bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars), [color](https://developer.apple.com/design/human-interface-guidelines/color))
- **MUST:** use the standard Back and Close buttons and keep the system back gestures (iOS edge swipe, Android predictive back). Screen titles are under 15 characters, and the app name is never used as a title. ([toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars))
- **SHOULD:** use a large title on iOS top-level screens. Allow one prominent toolbar action at most (for example Done), on the trailing side. ([toolbars](https://developer.apple.com/design/human-interface-guidelines/toolbars))
- **SHOULD:** don't use badges on tabs except for critical information. A "goal not met" state is not critical. ([tab-bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars))

### 3.2 Buttons
Source: [buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)
- **MUST:** one prominent (filled, accent) button per view: the most likely action, usually "Log 250 ml".
- **MUST:** show the preferred option through style, not size. Buttons in the same set share a size.
- **MUST:** never give a destructive action the primary role.
- **SHOULD:** labels start with a verb ("Add drink", "Save goal"). Use familiar icons for familiar actions (share, add).
- **SHOULD:** a button whose action takes time shows an inline activity indicator instead of blocking the screen.

### 3.3 Sheets, alerts and action sheets
Sources: [sheets](https://developer.apple.com/design/human-interface-guidelines/sheets), [alerts](https://developer.apple.com/design/human-interface-guidelines/alerts), [action-sheets](https://developer.apple.com/design/human-interface-guidelines/action-sheets), [modality](https://developer.apple.com/design/human-interface-guidelines/modality)
- **Custom drink sheet:** a resizable sheet at the medium detent, with a grabber and swipe-to-dismiss. Cancel goes on the leading side and Add/Done on the trailing side. Never show Cancel, Done and Back together. Show only one sheet at a time and don't stack sheets. If the person swipes to dismiss with unsaved input, confirm with an action sheet.
- **Alerts** are only for critical, actionable information. **Never show an alert at launch** and never use one for undoable actions. Titles state what happened. Buttons are one or two verbs, and "OK" is avoided unless the alert is purely informational. A destructive alert always has a "Cancel" button, and Cancel is never the default button.
- **Action sheets** offer choices tied to an action the person started, for example "Reset today's log?" with **Reset Today** (destructive, placed at the top) and **Cancel**. On watch, allow at most 4 buttons including Cancel. Action sheets never scroll.
- **Modality:** keep modal tasks short. Never build "an app inside the app". The modal's title names its task.

### 3.4 Progress indicators and loading
Sources: [progress-indicators](https://developer.apple.com/design/human-interface-guidelines/progress-indicators), [loading](https://developer.apple.com/design/human-interface-guidelines/loading), [launching](https://developer.apple.com/design/human-interface-guidelines/launching)
- **MUST:** local-first. Today's data shows instantly from the device. Never block the Today screen on the network.
- **MUST:** prefer determinate indicators. Never jump from a spinner to a bar. Avoid vague labels like "Loading…". Use specific ones, such as "Importing 30 days from Apple Health".
- **SHOULD:** show placeholder or skeleton content instead of a blank screen. Refresh automatically, and make pull-to-refresh optional.
- **Watch:** avoid loading indicators entirely. Show the cached state immediately. If an indicator is unavoidable, a 1–2 s spinner is still better than a blank screen. ([loading](https://developer.apple.com/design/human-interface-guidelines/loading), [feedback](https://developer.apple.com/design/human-interface-guidelines/feedback))

### 3.5 Lists, toggles, pickers, steppers and sliders
Sources: [lists-and-tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables), [toggles](https://developer.apple.com/design/human-interface-guidelines/toggles), [pickers](https://developer.apple.com/design/human-interface-guidelines/pickers), [steppers](https://developer.apple.com/design/human-interface-guidelines/steppers), [sliders](https://developer.apple.com/design/human-interface-guidelines/sliders)
- **Today's log list:** concise rows ("250 ml · Water · 10:42"). Swipe to delete with an undo affordance, and an Edit mode for people who can't swipe. Each row has a unique accessibility label.
- **Switch toggles only in list rows** (Settings). Outside lists, use a button that behaves as a toggle. The on and off states must differ by more than color: the switch thumb position counts, and custom toggles need an icon or label change.
- **Pickers** for medium-to-long ordered lists (drink type, time). Values are predictable and logically ordered. Show the picker in context, without switching views. **Time pickers use 5- or 15-minute intervals** for reminders. Use the compact date picker for backdating a drink.
- **Steppers** always sit next to the value they change. Pair one with a text field when large jumps are likely.
- **Sliders** put the minimum on the leading side and the maximum on the trailing side. Pair a slider with an exact value field.

### 3.6 Widgets, Lock Screen, Controls and Live Activities (iOS and Android home screen)
Sources: [widgets](https://developer.apple.com/design/human-interface-guidelines/widgets), [controls](https://developer.apple.com/design/human-interface-guidelines/controls), [live-activities](https://developer.apple.com/design/human-interface-guidelines/live-activities), [action-button](https://developer.apple.com/design/human-interface-guidelines/action-button), [app-shortcuts](https://developer.apple.com/design/human-interface-guidelines/app-shortcuts)
- **Widget purpose:** today's progress plus one quick-add action. Prefer dynamic content and avoid an icon-only "launcher" widget. Each size has a distinct purpose. Don't just stretch the small layout.
  - Small: progress gauge plus total ("1.2 / 2.0 L"). Tapping it opens Today.
  - Medium: progress plus 2–3 quick-add buttons (150, 250, 500 ml), with targets that are easy to tap with confidence.
  - Lock Screen and accessory widgets: circular gauge, rectangular progress bar with the time of the last drink, and an inline line of text. They follow the complication rules in section 6.
- **MUST:** text is at least 11 pt. Use the system font and semantic colors, and support Dynamic Type from Large to AX5. Margins are 16 pt (11 pt for tight groups).
- **MUST:** support full-color, accented/tinted, and vibrant/clear rendering modes. Meaning must survive a monochrome rendering, so never rely on color alone.
- **MUST:** the gallery preview shows realistic data. Placeholders use shapes, not a spinner. The widget description starts with a verb, for example "Track today's water and log a drink in one tap."
- **MUST:** don't recreate a widget look-alike inside the app.
- **Control Center / Lock Screen control and Action button:** offer a "Log Water" control button and an App Shortcut ("Log a glass of water"). The label starts with a verb, and the action runs without opening the app.
- **Live Activities:** only for bounded events of 8 hours or less, so **not for the all-day goal.** One allowed case is an opt-in "Hot day / Workout hydration session" with a defined end. Show no ads, update only when values change, and end it immediately when the session ends.
- **Android equivalents:** home-screen widgets (Glance) follow the same purpose and size rules. Quick Settings tiles mirror the Control Center control.

---

## 4. Patterns

### 4.1 Logging a drink (data entry)
Sources: [entering-data](https://developer.apple.com/design/human-interface-guidelines/entering-data), [pickers](https://developer.apple.com/design/human-interface-guidelines/pickers), [steppers](https://developer.apple.com/design/human-interface-guidelines/steppers), [feedback](https://developer.apple.com/design/human-interface-guidelines/feedback)

- **MUST: one tap for the common case.** A prominent "+ 250 ml" button (the person's default cup) sits on Today, within thumb reach.
- **MUST: choices beat typing.** Show 3–4 quick-add chips built from the person's own cup presets (for example Glass 250, Mug 300, Bottle 500). Custom amounts use a picker or stepper, with a numeric keypad only as a fallback.
- **MUST: pull data from the system.** Take the unit (ml or fl oz) from the locale, and the time defaults to now. Never ask for something the device knows. ([entering-data](https://developer.apple.com/design/human-interface-guidelines/entering-data), [settings](https://developer.apple.com/design/human-interface-guidelines/settings))
- **MUST: validate live.** Reject 0 and implausible single entries (for example over 2,000 ml) inline, next to the field. Disable "Add" until the value is valid.
- **SHOULD: prefill sensible defaults**: last used drink type, default cup, current time.
- **SHOULD:** drink type (water, tea, coffee and so on) is optional and second. It never blocks the one-tap path.
- **SHOULD:** backdating uses the compact date picker in 5-minute steps, inside the same sheet.
- **MUST:** after logging, the total updates in place with a short animation, a light haptic and the undo affordance (section 4.8). No alert, no navigation.
- **MUST:** keep the whole flow accessible: the quick-add chips have labels like "Add 250 milliliters of water", and the custom sheet works with VoiceOver and TalkBack, keyboard and Switch Control.

### 4.2 Progress ring / today view
Sources: [healthkit](https://developer.apple.com/design/human-interface-guidelines/healthkit) (Activity rings rules), [activity-rings](https://developer.apple.com/design/human-interface-guidelines/activity-rings), [gauges](https://developer.apple.com/design/human-interface-guidelines/gauges), [progress-indicators](https://developer.apple.com/design/human-interface-guidelines/progress-indicators)
- **MUST: never imitate Apple's Activity rings.** Don't use concentric red/green/blue rings, and never place our progress next to Activity rings without clear separation. Activity ring visuals are reserved for Move, Exercise and Stand. Our signature progress element should be **distinct**: for example a bunny-shaped cup or carrot glass filling with water, or a single thick ring in brand color with a droplet end cap and a clear label.
- **MUST:** show the number next to the visual: "1.2 L of 2.0 L · 60 %". The gauge's label states the current value and both ends of the range. ([gauges](https://developer.apple.com/design/human-interface-guidelines/gauges))
- **MUST:** going over the goal is shown with text or an icon (for example a "+200 ml" badge or a checkmark), not just a color change.
- **SHOULD:** the fill animates from the old value to the new value (250–400 ms spring). Under Reduce Motion it updates instantly or cross-fades.
- **MUST:** one accessibility element for the whole progress widget: "Today: 1.2 liters of 2 liters, 60 percent of goal."

### 4.3 Charts (History)
Sources: [charting-data](https://developer.apple.com/design/human-interface-guidelines/charting-data), [charts](https://developer.apple.com/design/human-interface-guidelines/charts)
- **MUST:** use common chart types. A **bar chart** for daily totals (week and month) and a dashed **goal rule line**. Optionally, a line chart for long-term trends.
- **MUST:** the Y axis starts at 0 for bars. Use familiar tick steps (0, 0.5, 1, 1.5, 2 L). Keep grid lines light and few.
- **MUST:** a headline summary above each chart, such as "Average 1.8 L a day this week · Goal met 5 of 7 days". Critical information never requires interaction to discover.
- **MUST:** keep charts simple. Details appear on tap or scrub, and the interaction targets are 44 pt or 48 dp even when the bars are thin (make the whole column tappable).
- **MUST:** charts are consistent. Use the same type, colors and layout across week, month and the watch.
- **MUST:** charts are accessible. Each bar has a label in full words, for example "December 6: 1,750 milliliters, goal met". Don't use subjective words like "almost". Spell out units and dates instead of "6/12" or "ml". Visible axis labels are hidden from VoiceOver and TalkBack. Provide a chart summary. On iOS, offer Audio Graphs where available.
- **MUST:** goal-met days get a marker (a check icon or bunny paw) in addition to the color.
- **Watch:** show glanceable mini-bars (last 7 days) at most, with no complex interaction. ([charts](https://developer.apple.com/design/human-interface-guidelines/charts), [Wear tiles](https://developer.android.com/design/ui/wear/guides/surfaces/tiles/bestpractices))

### 4.4 Reminders and notifications
Sources: [notifications](https://developer.apple.com/design/human-interface-guidelines/notifications), [managing-notifications](https://developer.apple.com/design/human-interface-guidelines/managing-notifications), [privacy](https://developer.apple.com/design/human-interface-guidelines/privacy), Android [notification permission](https://developer.android.com/develop/ui/views/notifications/notification-permission)

**Permission**
- **MUST:** never ask at launch. Ask when the person turns on reminders, either in onboarding after they see the value ("Want gentle sip reminders?") or in Settings. On Android 13 and later, notifications are **off by default** until permission is granted, and the app fully controls when the system dialog appears.
- **MUST:** the iOS pre-permission screen has **one button** that clearly leads to the system prompt (for example "Continue"). No "Allow" label that imitates the system, no second button, no close option. ([privacy](https://developer.apple.com/design/human-interface-guidelines/privacy)) To give people a way out, show the priming step only after they choose "Turn on reminders" themselves.
- **Android:** show an in-app rationale screen only when the system indicates a rationale is needed (`shouldShowRequestPermissionRationale`). Check whether notifications are enabled before relying on them, and show the off state in Settings with a direct link.
- **MUST:** if notifications are denied, the app still works. Show a quiet, inline "Reminders are off · Turn on in Settings" row. Never nag with a repeated prompt.

**Frequency and timing *(Bunny Sip defaults, built from HIG intent)***
- Reminders go out only inside the person's **active window** (default 08:00–21:00, editable). Quiet hours are outside that window. The app also defers to system Focus, Do Not Disturb and Scheduled Summary.
- Default cadence is every 2 hours, with **at most 6 reminders a day** (configurable 0–8).
- **Skip** a reminder if a drink was logged in the last 60 minutes. **Stop all reminders once the daily goal is met.**
- **Never send catch-up bursts** and **never re-send the same reminder** when it is ignored. ([notifications](https://developer.apple.com/design/human-interface-guidelines/notifications): "Avoid sending multiple notifications for the same thing.")
- If reminders are dismissed without action 3 days in a row, show an inline suggestion in the app (not a notification) to reduce frequency.
- **iOS interruption level:** reminders use **Active**, and a weekly summary uses **Passive**. **Never Time Sensitive, never Critical.** Hydration reminders are not urgent, and Time Sensitive is for events happening now or within an hour. ([managing-notifications](https://developer.apple.com/design/human-interface-guidelines/managing-notifications))
- **Android:** use separate channels ("Sip reminders", "Goal celebrations", "Weekly summary") so people can tune each one. Inexact scheduling is fine for reminders; don't request exact-alarm permissions.
- **MUST:** no marketing notifications without an explicit, separate opt-in, and an in-app setting to change that choice.

**Content**
- **MUST:** concise and informative, in sentence case and full sentences. Don't include the app name, because the system shows it. Example: title "Sip time", body "You're at 1.2 of 2 L. A glass now keeps you on track."
- **MUST:** don't instruct people to perform tasks inside the app. Offer **actions** instead.
- **MUST:** provide generic text for when previews are hidden ("Time for a sip of water"). Don't put sensitive health detail in short looks or on the Lock Screen.
- **MUST:** no guilt ("You forgot again!") and no fake urgency.
- **SHOULD:** a short, gentle custom sound is optional. Default to the system sound or silence.

**Actions (actionable notifications)**
- **MUST:** provide time-saving actions: **"Log 250 ml"** (the person's default cup) first, then **"Snooze 1 hr"**. iOS allows up to 4 actions and Android up to 3. The first non-destructive action is the one watch double tap triggers, so it must be the most common action. Each action has a recognizable icon (SF Symbol or Material icon). Never add an action that only opens the app. Destructive actions are avoided.
- **MUST:** logging from a notification gives immediate confirmation, for example the notification updates to "Logged 250 ml · 1.45 L today", and the widget and complication refresh.

**Badges**
- **MUST NOT:** use the app badge to show glasses remaining or any other progress number. Badges count unread notifications only, and our reminders don't need a badge.

**Foreground**
- When the app is open, don't show a banner. Update the Today view quietly instead.

### 4.5 Onboarding and launch
Sources: [onboarding](https://developer.apple.com/design/human-interface-guidelines/onboarding), [launching](https://developer.apple.com/design/human-interface-guidelines/launching), [privacy](https://developer.apple.com/design/human-interface-guidelines/privacy), [branding](https://developer.apple.com/design/human-interface-guidelines/branding)
- **MUST: the launch screen is not a splash screen.** It looks almost identical to the first screen (same background, no text, no logo). Launch instantly and restore the last state.
- **SHOULD:** if we want a bunny "hello" moment, it goes at the **start of onboarding** and lasts long enough to take in at a glance (about 1–2 s, skippable). It is never repeated on later launches.
- **MUST: value first, 3 screens or fewer.** *(Bunny Sip default flow)*
  1. Meet the bunny and set the goal, with a sensible prefilled default (for example 2.0 L, editable, with a note to check with a professional for medical needs). Units come from the locale.
  2. **Interactive first log:** "Tap to give Bunny their first sip." This teaches by doing.
  3. Optional: "Want gentle reminders?" Show the active-window preview, then the permission flow (section 4.4). "Not now" is an equally visible choice on this screen, *before* any priming screen.
- **MUST:** nonessential setup (cup presets, Health sync, watch setup, mascot customization) is postponed to contextual tips or Settings.
- **MUST:** no account required to start. No license or terms text in onboarding (the App Store and Play Store handle it). No rating or purchase prompt during onboarding.
- **MUST:** a skipped tutorial never comes back on its own, and it stays findable later in Settings > Help.
- **SHOULD:** prefer contextual tips over long tutorials, for example the first time someone opens History: "Tap a bar to see that day."

### 4.6 Settings
Sources: [settings](https://developer.apple.com/design/human-interface-guidelines/settings), [writing](https://developer.apple.com/design/human-interface-guidelines/writing), Health Connect [permissions UX](https://developer.android.com/health-and-fitness/health-connect/ui/permissions)
- **MUST:** keep it to the fewest settings possible, with good defaults. Proposed groups: **Goal** (daily goal, units), **Cups** (presets), **Reminders** (on/off, active window, interval, max per day, "Stop after goal met"), **Feedback** (Haptics, Sounds), **Health** (Apple Health or Health Connect sync), **Help and privacy**.
- **MUST NOT:** duplicate system settings. No in-app dark mode, text size, or language controls. Link to the system settings instead.
- **MUST:** labels are plain and describe the *on* state. When pointing to a system setting, give a direct button ("Open Notification Settings") rather than directions.
- **SHOULD:** task-specific options stay in their screens, for example the History range selector lives on History.
- **Watch:** no settings in the system Settings app. Put a few essentials at the bottom of the main view, or behind a More menu. ([settings](https://developer.apple.com/design/human-interface-guidelines/settings))

### 4.7 Empty states and error states
Sources: [writing](https://developer.apple.com/design/human-interface-guidelines/writing), [feedback](https://developer.apple.com/design/human-interface-guidelines/feedback), [alerts](https://developer.apple.com/design/human-interface-guidelines/alerts), [tab-bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- **Empty states MUST** say what's next and give a button for it. For example, Today: "No sips yet today. Bunny's ready when you are." with a **[Log 250 ml]** button. History on day one: "Your week will appear here after your first day." Empty states are temporary, so keep them warm and short. The mascot can appear there and be ignored by screen readers.
- **Errors MUST** appear next to the problem, without blame, and with a fix. Write "Enter an amount between 1 and 2,000 ml.", not "Invalid input." **No "Oops!" or "Uh-oh"**: the HIG calls these unnecessary and insincere, even for a cute app.
- **Sync errors:** saving locally never fails visibly. A sync problem shows as a passive status ("Will sync when you're back online") near the content, **not an alert**. Use an alert only when data loss is possible and an action is needed.
- **Notifications are never used for errors.** Show errors in the app. ([notifications](https://developer.apple.com/design/human-interface-guidelines/notifications))
- **Show why something can't be done**, for example "Health sync is off. Turn on in Settings."

### 4.8 Undo
Sources: [undo-and-redo](https://developer.apple.com/design/human-interface-guidelines/undo-and-redo), [alerts](https://developer.apple.com/design/human-interface-guidelines/alerts), [accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)
- **MUST:** logging and deleting are instant and undoable. **No "Are you sure?" alerts.**
- **MUST:** after each log or delete, show a non-blocking undo bar, for example "Added 250 ml · **Undo**". It says exactly what will be undone and highlights the result when undone (the total animates back).
- **MUST:** undo must not depend on a timer alone, because auto-dismissing elements are hard for people who need more time. Keep the undo bar up for at least 6–10 s *(Bunny Sip default)*, extend it with Android's accessibility timeout, and don't dismiss it while focused by VoiceOver or TalkBack. **The same undo is always available afterwards** by editing or deleting from today's log list.
- **SHOULD:** support the system's shake-to-undo on iOS without redefining it.
- **SHOULD:** for bulk actions ("Reset today", "Delete all data") use an action sheet confirmation, because these are deliberate but hard to recover from. In Assistive Access, confirm twice.
- **Watch:** watchOS has no system undo. Show an inline "Remove" option on the confirmation and in today's list.

### 4.9 Ratings and reviews
Source: [ratings-and-reviews](https://developer.apple.com/design/human-interface-guidelines/ratings-and-reviews)
- **MUST:** use only the system prompt (SKStoreReview / Play In-App Review). Never ask on first launch, in onboarding, or mid-log.
- *(Bunny Sip default)* Ask after a positive moment at a natural break, for example after the first 7-day streak celebration closes. Wait at least 2 weeks between attempts. iOS caps the prompt at 3 per year.

### 4.10 Health data (Apple Health and Health Connect)
Sources: [healthkit](https://developer.apple.com/design/human-interface-guidelines/healthkit), [privacy](https://developer.apple.com/design/human-interface-guidelines/privacy), Health Connect [UI guidelines](https://developer.android.com/health-and-fitness/health-connect/ui/guidelines) and [permissions](https://developer.android.com/health-and-fitness/health-connect/ui/permissions)
- **MUST:** request water (dietary water / HydrationRecord) read/write permissions **only when the person turns on sync**, never at launch. Request only the types we use.
- **MUST:** add clear purpose strings, for example "Bunny Sip saves the water you log to Apple Health so it appears alongside your other health data." Never build a custom screen that mimics the system permission sheet.
- **MUST:** manage sharing **only through the system** (Settings > Privacy > Health on iOS; the Health Connect app on Android). In-app, provide a **"Manage access"** button that deep-links there. On Android, add a "Sync with Health Connect" toggle that pauses sync.
- **Health Connect specifics:** use Health Connect's own terms (data access, permissions). Don't say "Connect to Health Connect". Use button labels like "Set up" or "Choose data to share". If the person cancels the request **twice in a row**, show a fallback screen explaining how to enable access in Health Connect settings. Show an "insufficient access" state wherever a feature needs a missing permission. The Health Connect icon goes only on white or very light gray.
- **Apple Health naming:** say "Apple Health" and never "HealthKit" in the UI. The Apple Health icon is never used as a button and never altered, and its name appears next to it.
- **MUST:** handle revoked permission gracefully. The app keeps working on local data.

---

## 5. Brand, icon and voice

### 5.1 App icon
Sources: [app-icons](https://developer.apple.com/design/human-interface-guidelines/app-icons), [branding](https://developer.apple.com/design/human-interface-guidelines/branding)
- **MUST:** keep it simple and recognizable: a bunny silhouette and a water droplet, built from bold, overlapping filled shapes. **No text, no photos, no UI replicas, no Apple hardware.**
- **MUST (iOS):** provide a layered Icon Composer file (1024x1024 square, unmasked). Provide **default, dark, clear and tinted** variants that keep the same core features. Let the system add highlights, shadows and glass. Don't bake in shadows, bevels or glows. Keep primary content centered.
- **MUST (watchOS):** no black background, because the icon would vanish against the watch display. Use the circular mask with content centered.
- **MUST (Android):** an adaptive icon (foreground and background layers) plus a **monochrome layer** for themed icons. Wear OS tiles need a monochrome app icon if they use dynamic theming.
- **MAY:** offer alternate icons (bunny outfits) in Settings as a reward. Each alternate needs its own dark, clear and tinted variants.

### 5.2 Branding and mascot use
Source: [branding](https://developer.apple.com/design/human-interface-guidelines/branding)
- **MUST:** branding defers to content. No persistent logo or header banner, and the mascot never pushes the progress number or log button out of view.
- **MUST:** use familiar components and standard placements. The bunny decorates them and doesn't replace them. For example, the bunny can live inside the progress visual, but the button is still a standard button.
- **MUST:** decorative bunny images are hidden from VoiceOver and TalkBack. Meaningful ones, such as a reward badge, have labels.

### 5.3 Writing and inclusion
Sources: [writing](https://developer.apple.com/design/human-interface-guidelines/writing), [inclusion](https://developer.apple.com/design/human-interface-guidelines/inclusion)
- Voice: warm, encouraging, short. Match tone to context: light and playful for celebrations, plain and direct for errors and privacy.
- Address people as "you". Avoid "the user". Use possessives sparingly ("History", not "Your History").
- Use plain language: no jargon ("hydration debt"), no idioms that won't localize, and careful humor.
- Keep the bunny's identity neutral, or let people customize it. Avoid gendered copy ("he's thirsty") unless the person sets it. Don't ask for gender. If body data is ever needed for goal suggestions, make it optional with inclusive options.
- Avoid health claims and shaming language. Goals are suggestions.
- Pick one capitalization style and use it everywhere: title case for buttons and notification actions, sentence case for body text and notification content.
- Plan for localization: allow 30–40 % text expansion, right-to-left mirroring (the progress fill direction follows reading direction), and locale-formatted numbers, units and times.

---

## 6. Watch rules (Apple Watch and Wear OS)

Sources: [designing-for-watchos](https://developer.apple.com/design/human-interface-guidelines/designing-for-watchos), [complications](https://developer.apple.com/design/human-interface-guidelines/complications), [widgets](https://developer.apple.com/design/human-interface-guidelines/widgets) (Smart Stack), [digital-crown](https://developer.apple.com/design/human-interface-guidelines/digital-crown), [gestures](https://developer.apple.com/design/human-interface-guidelines/gestures) (double tap), [always-on](https://developer.apple.com/design/human-interface-guidelines/always-on), [notifications](https://developer.apple.com/design/human-interface-guidelines/notifications), [layout](https://developer.apple.com/design/human-interface-guidelines/layout), [buttons](https://developer.apple.com/design/human-interface-guidelines/buttons); Wear OS: [getting started](https://developer.android.com/training/wearables/design/getting-started), [tiles best practices](https://developer.android.com/design/ui/wear/guides/surfaces/tiles/bestpractices), [complications](https://developer.android.com/design/ui/wear/guides/surfaces/complications), [accessibility](https://developer.android.com/training/wearables/accessibility), [rotary input](https://developer.android.com/training/wearables/compose/rotary-input)

### 6.1 Core principles
- **Glanceable in 2 seconds** *(Bunny Sip target)*. Apple describes watch interactions as lasting "less than a minute", and Google gives tiles about **7 seconds** of screen time. Our bar is stricter: after a wrist raise, progress is readable in about 2 s, and logging is done in **1 tap**.
- **Single-screen, shallow hierarchy.** Main view: big progress number and visual, one **full-width primary button "+250 ml"**, and a secondary "Other amount" button. Nothing else above the fold.
- **The watch works on its own.** Logging works offline and without the phone. It syncs later silently, with no spinners.
- Design **round-first** on Wear OS: round screens have about 22 % less space and need larger text margins.
- **Test in motion.** Use large text, high contrast, and the most important number first. ([workouts](https://developer.apple.com/design/human-interface-guidelines/workouts))

### 6.2 Layout and input
- **Buttons:** full-width for primary actions. At most **2 text buttons or 3 icon buttons per row**, and buttons stacked together share one height. Targets are 44 pt (Apple) or 48 dp (Wear; 40 dp only when space requires it).
- **Text:** SF Compact or Roboto, with a 12 pt minimum and the semantic text styles. Support up to 140 % enlargement on watchOS and the Wear font-size setting. Wrap text with hyphenation, and add an ellipsis only as a last resort.
- **Digital Crown / rotary input (RSB, bezel):** primary vertical navigation and scrolling. Use it in the "Other amount" picker to adjust in **50 ml detents** with haptic ticks and live visual feedback. Update speed matches turn speed. Apps can't use Crown *presses*.
- **Double tap (watchOS 11 and later):** on the non-scrolling main view, the **primary action is "+250 ml"**. Don't assign a primary action in scrolling or list views.
- **Action button (Ultra):** offer the "Log Water" App Shortcut. A second press should advance or add to the first, not undo it.
- **No custom gestures** that conflict with system edge swipes.
- **Haptics:** `.success` after a log and `.click` for increments. Use `.notification` only for notifications.

### 6.3 Complications (Apple Watch)
- **MUST:** support all accessory families, each with a **distinct deep link**:
  - **Circular:** a **closed gauge** (percent of goal) with a droplet or bunny glyph and the value ("60%"). Text is rounded, medium weight, 12–14.5 pt depending on case size.
  - **Corner:** gauge plus a short value ("1.2L"). Text 10–12 pt semibold.
  - **Inline:** text only, for example "1.2 of 2 L".
  - **Rectangular:** title, progress bar, "Last sip 10:42", or a 7-day mini-bar chart. Text 16.5–19.5 pt. This family can also appear in the **Smart Stack**.
- **MUST:** works in **tinted mode**. Meaning can't rely on color, and supply tinted versions of full-color art. Use **line widths of 2 pt or more**.
- **MUST:** static placeholder images for each family, and a timeline that updates on every log and resets at midnight.
- **MUST:** privacy. Offer a setting to hide amounts on Always On and the watch face.
- **SHOULD:** offer multiple complications, for example "Today's progress" and "Quick log", so people can build a hydration-centered face.

### 6.4 Smart Stack widget (watchOS)
- Show progress and a quick-add, with a background color that carries meaning, for example a water-blue fill height that matches progress.
- Provide relevance signals, such as morning, the afternoon slump, and after a workout, so the system surfaces the widget at the right moments. Don't promote the widget artificially.

### 6.5 Tiles (Wear OS)
- **MUST:** use a **black background**, never a full-bleed color or image. **Don't draw the app icon** in the tile; the system shows it.
- **MUST:** one primary use case. Show the progress ring or arc with "1.2 / 2.0 L", plus **2–3 quick-add buttons** (for example 150 / 250 / 500). Each is at least 48 dp tall, and the title is hidden on small screens (under 225 dp) to keep that height.
- **MUST:** at least one container, with the whole tile tappable into the app. Every visible container does something, with no decorative containers. The primary action uses the primary color role and secondary actions use tonal or secondary roles. Don't fill every button with the primary color.
- **MUST:** show a glanceable chart at most (a simple arc or 7 mini-bars), never detailed numbers.
- **MUST:** content descriptions on the tile and each button, without the words "tile" or "button".

### 6.6 Complications (Wear OS)
- Provide **RANGED_VALUE** (value, min = 0, max = goal) with an icon and short text, plus **SHORT_TEXT** ("1.2L"), **SMALL_IMAGE** or **ICON** (bunny or droplet), and **LONG_TEXT** ("1.2 of 2 L · last 10:42"). Use GOAL_PROGRESS where the watch face supports it.
- A **tap may perform a self-contained action**. Google's own example is a "Water Count" complication that increments the count on tap. Offer a dedicated "Quick log +250" complication whose label makes the tap's result predictable, and keep the progress complication's tap opening the app.
- Provide burn-in-protection icons for ambient mode. Content descriptions match exactly what's shown ("1.2 liters of 2 liters").
- Don't build an "open app" shortcut complication; the system already provides one.

### 6.7 Watch notifications
- Short look: minimal and private (title only, for example "Sip time"). Long look: progress plus actions **"Log 250 ml"** first (the double tap target), then **"Snooze 1 hr"**. Always provide a static long-look interface, ideally a dynamic one too. Use a brand-colored sash.
- Don't deliver the same reminder twice to phone and watch. Rely on system bridging.

### 6.8 Always On and ambient
- Keep the progress number legible and dim everything else. Keep the layout identical when entering Always On, with interactive elements shown as unavailable rather than removed. Animations settle to rest instead of cutting off, and there are no animations in low-luminance mode. Hide amounts if the privacy option is on.

---

## 7. Accessibility checklist (release gate)
Sources: [accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), [voiceover](https://developer.apple.com/design/human-interface-guidelines/voiceover), [charts](https://developer.apple.com/design/human-interface-guidelines/charts), [color](https://developer.apple.com/design/human-interface-guidelines/color), Android [accessibility](https://developer.android.com/guide/topics/ui/accessibility/apps), [Wear OS accessibility](https://developer.android.com/training/wearables/accessibility)

**Screen readers (VoiceOver / TalkBack)**
- [ ] Every interactive element has a label that states its purpose and result ("Add 250 milliliters of water"), without the control type ("button") in the label. Expose the role semantically.
- [ ] Labels are unique within a list. Log rows read "250 milliliters, water, 10:42 AM".
- [ ] Progress is grouped into one element with its value and percentage. Value changes are announced after a log ("Added. 1.45 liters of 2 liters.").
- [ ] Decorative bunny art, confetti and background water are hidden from assistive technologies.
- [ ] Each screen has a unique title, and headings are marked for the rotor.
- [ ] Reading order matches the visual order. Related items are grouped (chip label and amount).
- [ ] Charts have per-bar labels, a summary, and axis text hidden from AT. Audio Graphs on iOS where available.
- [ ] Watch complications, Smart Stack widgets, tiles and Wear complications all have content descriptions.
- [ ] Wear list items are 32 dp or taller, with padding at the top and bottom of the list.

**Text and layout**
- [ ] Dynamic Type works from xSmall to AX5 (iOS) and font scale to 200 % (Android), with no clipped or overlapping text and no truncated key numbers. Rows stack at accessibility sizes.
- [ ] Watch text works at 140 % enlargement.
- [ ] Bold Text, Increase Contrast, Reduce Transparency and Smart Invert all verified.
- [ ] Contrast is 4.5:1 for text (3:1 for large or bold), 3:1 for meaningful graphics. Checked in light, dark and Increase Contrast.

**Color and signals**
- [ ] No information depends on color alone: goal met has a checkmark, over-goal has a "+" label, chart series use pattern or label, toggles show more than a color change.
- [ ] Checked with color-blindness filters (protanopia, deuteranopia, tritanopia) and grayscale. Widgets and complications checked in tinted and monochrome modes.

**Motion and time**
- [ ] Reduce Motion / Remove animations: no bounce, no confetti, cross-fades only, and still gives haptic plus text feedback.
- [ ] No flashing content. No looping animations without a stop.
- [ ] Nothing important auto-dismisses on a timer alone. Undo stays reachable in the log list.

**Input**
- [ ] All targets are 44 pt or 48 dp or larger (40 dp is the floor on Wear). Spacing between adjacent targets prevents mis-taps.
- [ ] Every swipe action has a visible alternative (an Edit mode or a button). Every gesture has a tap alternative.
- [ ] Works with Voice Control (visible labels match accessibility names), Switch Control, Full Keyboard Access and AssistiveTouch.
- [ ] Siri / App Shortcuts and Google Assistant App Actions offer "Log water" for voice-only use.
- [ ] Watch: rotary input scrolls every scrollable view, so TalkBack users never need two-finger scrolling.

**Feedback**
- [ ] Every sound cue has a haptic and a visual equivalent. Every haptic has a visual equivalent. Haptics and sounds can be turned off.

**Cognitive**
- [ ] One primary action per screen. Assistive Access (iOS) shows a reduced Today/Log flow with double confirmation for destructive actions.

---

## 8. Platform parity notes (making Android feel native)
Sources: Material 3 tokens (androidx), [Android accessibility](https://developer.android.com/guide/topics/ui/accessibility/apps), [notification permission](https://developer.android.com/develop/ui/views/notifications/notification-permission), [Health Connect UI](https://developer.android.com/health-and-fitness/health-connect/ui/guidelines)

| Concern | iOS | Android |
|---|---|---|
| Primary log action | Prominent filled button on Today | Same, or an extended FAB "+ 250 ml" |
| Navigation | Native tab bar (Liquid Glass) | Material navigation bar (3–5 items); predictive back |
| Transient confirmation and undo | Custom non-blocking banner (no native toast) | Material Snackbar with an "Undo" action |
| Confirm destructive | Action sheet | Material dialog / bottom sheet |
| Pickers | Native wheel / compact date picker | Material time and date pickers |
| Haptics | UIFeedbackGenerator (impact, selection, notification) | HapticFeedbackConstants (`CONFIRM`, `REJECT`, `CLOCK_TICK`) |
| Theme | Follow system appearance; semantic colors | Follow system dark theme; consider Material You dynamic color for chrome, keep the brand palette in content |
| Typography | SF Pro / SF Pro Rounded, Dynamic Type | Roboto or brand font in sp; M3 type scale |
| Health | Apple Health (dietary water) | Health Connect (Hydration) |
| Quick access | Widgets, Lock Screen widgets, Control Center control, Action button, Siri | Home-screen widgets, Quick Settings tile, App Actions |
| Watch | Complications, Smart Stack, double tap, Digital Crown | Tiles, complications, rotary input |

Expo/React Native implications (design-level only): prefer libraries that render **native** platform controls (tab bar, date and time pickers, switches, sheets, haptics) over JS look-alikes, so the platform behaviors in this document come for free. Every custom component must reproduce pressed states, accessibility roles and labels, font scaling, and Reduce Motion behavior.

---

## 9. Do / Don't for a playful bunny hydration app

**Do**
- Do make "+250 ml" a one-tap action everywhere: Today, widget, notification, watch, tile, complication.
- Do let the bunny react briefly and kindly (an ear twitch on a log, a hop at goal) and fall silent under Reduce Motion.
- Do celebrate the daily goal once, briefly, and let a tap skip it.
- Do pair every celebration with a matching soft success haptic, and let people turn haptics off.
- Do keep pastels on surfaces and use deep, high-contrast tones for text and numbers.
- Do show numbers next to every visual: "1.2 of 2 L".
- Do stop reminders once the goal is met, and respect quiet hours and Focus.
- Do ask for notification and Health permissions only when the person turns those features on.
- Do make empty states welcoming, with a clear next action.
- Do use system dark mode, Dynamic Type and native controls; dress them up, don't replace them.
- Do give watch faces glanceable, tint-safe complications and design Wear tiles on black.
- Do write labels in full words for screen readers ("milliliters", "December 6").

**Don't**
- Don't make anyone feel guilty. No sad, thirsty or crying bunny, no "You failed", no streak-shaming.
- Don't send repeat or catch-up reminders, use Time Sensitive or Critical, or use badges to count glasses.
- Don't imitate Apple Activity rings or use concentric multi-color rings.
- Don't put confetti, bounce or long animations on every log, or make people wait for an animation.
- Don't show a branded splash or logo on the launch screen, or the logo throughout the app.
- Don't put text, photos or tiny details in the app icon, or use a black watch icon background.
- Don't confirm routine actions with alerts. Use undo instead. Never show an alert at launch.
- Don't add an in-app dark mode switch or text-size setting.
- Don't use thin, decorative fonts for body text or anything below 11 pt (12 pt on watch).
- Don't write "Oops!", cutesy error messages, or untranslatable puns in critical copy.
- Don't put spinners on the watch, require the phone to log, or nest navigation on the watch.
- Don't use a Live Activity for the all-day goal, or put ads or upsells in widgets, notifications or Live Activities.

---

## 10. Source index

Apple HIG (all under `https://developer.apple.com/design/human-interface-guidelines/`):
accessibility, color, dark-mode, typography, layout, motion, materials, app-icons, branding, inclusion, writing, feedback, playing-haptics, onboarding, launching, notifications, managing-notifications, privacy, settings, gestures, charting-data, entering-data, loading, modality, ratings-and-reviews, workouts, healthkit, activity-rings, undo-and-redo, buttons, sheets, tab-bars, toolbars, progress-indicators, sliders, steppers, pickers, toggles, alerts, action-sheets, lists-and-tables, charts, gauges, widgets, complications, live-activities, controls, action-button, sf-symbols, voiceover, designing-for-ios, designing-for-watchos, digital-crown, always-on.

Google / Android:
- Material 3 tokens: motion durations, easing, springs, shape, type scale (androidx `compose/material3/.../tokens/*.kt`), mirroring m3.material.io
- Accessibility: https://developer.android.com/guide/topics/ui/accessibility/apps
- Notification permission: https://developer.android.com/develop/ui/views/notifications/notification-permission
- Wear OS getting started: https://developer.android.com/training/wearables/design/getting-started
- Wear OS tiles best practices: https://developer.android.com/design/ui/wear/guides/surfaces/tiles/bestpractices
- Wear OS complications: https://developer.android.com/design/ui/wear/guides/surfaces/complications
- Wear OS accessibility: https://developer.android.com/training/wearables/accessibility
- Wear OS rotary input: https://developer.android.com/training/wearables/compose/rotary-input
- Health Connect UI guidelines: https://developer.android.com/health-and-fitness/health-connect/ui/guidelines
- Health Connect permissions and data access: https://developer.android.com/health-and-fitness/health-connect/ui/permissions
