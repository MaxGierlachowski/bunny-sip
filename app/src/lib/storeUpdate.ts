import { createAppUpdater } from '@mxgi/app-kit/native'
import Storage from 'expo-sqlite/kv-store'

/**
 * Newer versions of store builds (docs/updates.md). The GitHub APK has its own updater (appUpdate.ts); it does not come
 * from Google Play, so it never shows a second prompt.
 */
export const storeUpdater = createAppUpdater({
  feedUrl: 'https://raw.githubusercontent.com/MaxGierlachowski/bunny-sip/app-updates/updates.json',
  homeCountry: 'AT',
  storage: Storage,
  storageKey: 'bunny-sip-store-update',
})
