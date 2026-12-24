# App updates

Where a copy was installed from decides how it learns about a newer version. Only one way is ever active.

| Copy | Looks at | Prompt | "Update" leads to |
| --- | --- | --- | --- |
| GitHub APK | newest GitHub release (`lib/appUpdate.ts`) | toast | own download and installer |
| Google Play (`EXPO_PUBLIC_STORE=play`) | Play In-App Updates | Google's dialog, then our "Restart" sheet | background download by Play |
| App Store | `itunes.apple.com/lookup` for the phone's region | our sheet | App Store page |
| TestFlight | `testflight.json` on the branch `testflight` | our sheet | the app in TestFlight |
| Development, simulator, ad hoc, web | nothing | none | |

- Code: `app/src/lib/storeUpdate.ts` (source, comparison, "Later"), `app/src/lib/playUpdate.android.ts` (Play) and
  `app/src/features/settings/store-update.tsx` (when and how to ask).
- It checks on start and on return to the app, at most every 10 minutes. Offline and on errors it stays silent.
- The prompt waits until one of the tabs is in front with no sheet, form, onboarding or keyboard open.
- Each version is offered at most once a day, whatever the answer was. A newer version asks again.
- Play uses [`expo-in-app-updates`](https://github.com/SohelIslamImran/expo-in-app-updates) (MIT), a thin module over
  Google's library. It is linked on Android only (`expo.autolinking.ios.exclude` in `app/package.json`). If Play reports
  a failed update, the library opens the Play Store page.
- iOS: TestFlight and App Store builds differ only in Apple's signed app transaction (`sandbox` or `production`,
  `expo-application`). App Review runs in the sandbox too. The prompt therefore needs the TestFlight app on the phone, and
  the newest TestFlight build should be the one that is submitted for review.

## testflight.json

Apple has no public API for the newest TestFlight build. After an upload, the job `testflight` in `ios.yml` asks App Store
Connect every minute (up to 90 times) until internal testers can install the build. Then it replaces the branch `testflight`,
which holds only `{"build": 41}`. The build number is the run number of `ios.yml`. No workflow listens to that branch, and
pushes with `GITHUB_TOKEN` never start one. The first upload creates the branch; until then there is no prompt.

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
