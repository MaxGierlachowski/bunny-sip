import { createApkUpdater } from '@mxgi/app-kit/apk-update'

/** Release this APK was built as (set by CI), undefined for local builds. */
export const currentRelease = process.env.EXPO_PUBLIC_RELEASE || undefined

/** Self updates of the APK from GitHub releases. Google Play builds are updated by Google Play. */
export const apkUpdater = createApkUpdater({
  repository: 'MaxGierlachowski/bunny-sip',
  current: currentRelease,
  enabled: process.env.EXPO_PUBLIC_STORE !== 'play',
  // The release asset keeps its old name: builds already installed look for exactly this file.
  asset: (tag) => `BunnySip-${tag}.apk`,
})
export const canSelfUpdate = apkUpdater.available
