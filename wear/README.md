# Bunny Sip for Wear OS

Standalone Wear OS app (Kotlin, Compose for Wear OS Material 3, Tiles, Complications). It works without the phone:
drinks are stored on the watch and synced straight with the Bunny Sip server when an account is connected.

- **Home**: the bunny sits next to a glass that fills with today's water, with drunk ml and goal. The bunny's mood follows
  the phone app's moods (sleepy, thirsty, happy, celebrating). One tap on the edge button logs 250 ml. Turn the crown or
  bezel first to change the amount in 50 ml steps (haptic ticks). An undo chip shows for 5 s after each log.
- **Second page** (swipe left): today's drinks (tap one to remove it), sync status, connect account / sign out.
- **Tile**: progress arc, "x / y ml" and a "+250 ml" button that logs without opening the app.
- **Complication**: `RANGED_VALUE` (0 to goal) and `SHORT_TEXT`; tapping opens the app.
- Day logic like the phone: the day starts at `dayStart` (default 04:00), goal and times come from the synced settings,
  amounts count with hydration factors (milk 1.2, sports drink 1.1, smoothie and soup 0.9, the rest 1.0).

Code: `Domain.kt` (pure logic, unit tested), `Api.kt` (device login and `POST /api/sync`), `Bunny.kt` (DataStore,
Keystore token, WorkManager sync), `MainActivity.kt` (screens), `Art.kt` (bunny and glass on a Canvas),
`Surfaces.kt` (tile, complication, quick log).

## Build

Needs JDK 17+ and the Android SDK (`platforms;android-37.2`, compileSdk; targetSdk is 36). Put `sdk.dir=/path/to/sdk`
into `local.properties` or set `ANDROID_HOME`.

```sh
./gradlew assembleRelease testReleaseUnitTest                     # offline only build
./gradlew assembleRelease -PbunnyApiUrl=https://bunny.example.com  # with sync
```

The APK lands in `app/build/outputs/apk/release/app-release.apk`. Release builds use R8 and are signed with the debug key,
or with the phone's upload key when `BUNNY_STORE_FILE` and `BUNNY_KEY_PASSWORD` are set (key alias `upload`).
`BUNNY_RELEASE=002` sets `versionName` 002 and `versionCode` 1000002 (watch codes never collide with the phone's).
CI: `.github/workflows/wear.yml` builds on changes to `wear/` and attaches `BunnySip-Wear-<tag>.apk` to tagged releases.

## Install on a watch

1. On the watch: Settings, System, About, tap the build number 7 times. Then Developer options: ADB debugging and
   Debug over Wi-Fi on (note the address shown).
2. `adb connect <watch-ip>:<port>` (newer watches: Wireless debugging, `adb pair <ip>:<pair-port>` with the shown code first).
3. `adb install -r BunnySip-Wear-<version>.apk`
4. Add the tile (swipe to the tiles, long press, +) and the complication (long press the watch face, Edit).

## Connect an account (device code)

1. On the watch, second page, **Connect account**. The watch asks the server for a code
   (`POST /api/auth/device/code`, client id `bunny-sip-wear`) and shows it large, e.g. `XQ6H LV8W`.
2. On the phone, signed in: **Settings, Connect watch**, enter the code and approve.
3. The watch polls `POST /api/auth/device/token` every 5 s and receives a session token. It is encrypted with an
   AES key from the Android Keystore before it is stored. Everything logged on the watch so far is uploaded.

Sync runs after each log (debounced 5 s), when the app opens, and hourly in the background while signed in.
Conflicts: last write wins by `updatedAt`, deletions are tombstones. Without `bunnyApiUrl` the watch works offline only
and says so on the second page.
