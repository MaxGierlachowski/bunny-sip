# App updates

Where a copy was installed from decides how it learns about a newer version. Only one way is ever active.

| Copy | Looks at | Prompt | "Update" leads to |
| --- | --- | --- | --- |
| GitHub APK | newest GitHub release (`lib/appUpdate.ts`) | toast | own download with the banner, then the installer |
| Google Play (`EXPO_PUBLIC_STORE=play`) | Play In-App Updates | Google's dialog | background download by Play with the banner, then the restart |
| App Store | `itunes.apple.com/lookup` for the phone's region | our sheet | App Store page |
| TestFlight | `updates.json` on the branch `app-updates` | our sheet | the app in TestFlight |
| Development, simulator, ad hoc, web | nothing | none | |

- The logic is shared with our other apps and lives in [app-kit](https://github.com/MaxGierlachowski/app-kit) (source,
  comparison, "Later", Google's Play library, the APK installer). Here are only the settings (`app/src/lib/storeUpdate.ts`,
  `app/src/lib/appUpdate.ts`) and the sheets (`app/src/features/settings/store-update.tsx`, `update.tsx`, `update-banner.tsx`).
- It checks on start and on return to the app, at most every 15 minutes. Offline and on errors it stays silent.
- The prompt waits until one of the tabs is in front with no sheet, form, onboarding or keyboard open.
- On Android a banner above the tab bar shows the download and then "Install" (`app/src/features/settings/update-banner.tsx`).
  It stays until the update is installed. TestFlight and the App Store load updates themselves and report no progress, so iOS
  has none.
- Each version is offered at most once a day, whatever the answer was. A newer version asks again.
- App Review runs a TestFlight-like copy too. The prompt therefore needs the TestFlight app on the phone, and the newest
  TestFlight build should be the one that is submitted for review.

## updates.json

Apple has no public API for the newest TestFlight build. After an upload, the job `testflight` in `ios.yml` asks App Store
Connect every minute until internal testers can install the build. Then it replaces the branch `app-updates`, which holds
only that file. The build number is the run number of `ios.yml`. No workflow listens to that branch, and pushes with
`GITHUB_TOKEN` never start one. The first upload creates the branch; until then there is no prompt.

If the job times out, the build is probably not assigned to a tester group. Assign it and re-run only the failed job.
External testers may see the prompt before Apple has approved the build for them.

## Testing

Only a copy that a store installed can show the real prompt, and it must already contain this code.

- **Google Play**: install release N from the internal test through the Play Store, upload N+1, wait until the Play Store
  offers it, then open the app. If nothing appears, open the app's page in the Play Store once, it caches what is available.
  [Internal app sharing](https://developer.android.com/guide/playcore/in-app-updates/test) works too.
- **TestFlight**: install build N, run the iOS workflow for N+1, wait for the job `testflight`, turn automatic updates off in
  TestFlight, open the app. GitHub caches the file for about five minutes.
- **App Store**: only once the app is published and a second version is live.
- "Later" lasts a day. Reinstalling the app forgets it.
