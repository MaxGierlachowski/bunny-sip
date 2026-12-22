import { DownloadTask, File, Paths } from 'expo-file-system'
import * as IntentLauncher from 'expo-intent-launcher'
import { Platform } from 'react-native'

/**
 * Self updates from GitHub releases, the same way Burrow Cinema does it:
 * compare the release number baked into this build with the newest release,
 * download its APK and hand it to the Android installer.
 */
const RELEASES = 'https://github.com/MaxGierlachowski/bunny-sip/releases'
const GRANT_READ_URI_PERMISSION = 1

/** Release this APK was built as (set by CI), undefined for local builds. */
export const currentRelease = process.env.EXPO_PUBLIC_RELEASE || undefined
export const canSelfUpdate = Platform.OS === 'android' && !!currentRelease && process.env.EXPO_PUBLIC_STORE !== 'play'

export type AppRelease = { tag: string; apkUrl: string }

export function isNewer(tag: string, current = currentRelease) {
  return Number(tag) > Number(current ?? 0)
}

/** The newest release, or null when this build is already on it. */
export async function findUpdate(): Promise<AppRelease | null> {
  // The release page redirects to /releases/tag/<newest> and has no API rate limit.
  const res = await fetch(`${RELEASES}/latest`, { method: 'HEAD' })
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
  const tag = res.url.split('/tag/')[1]
  // Releases are numbered (001, 002, ...); anything else never ends up in a download URL.
  if (!tag || !/^\d+$/.test(tag) || !isNewer(tag)) return null
  // The release asset keeps its old name: builds already installed look for exactly this file.
  return { tag, apkUrl: `${RELEASES}/download/${tag}/BunnySip-${tag}.apk` }
}

const apkFile = () => new File(Paths.cache, 'bunny-sip-update.apk')

/** Removes the APK of the last update, it is installed by now. */
export function cleanupUpdate() {
  try {
    if (apkFile().exists) apkFile().delete()
  } catch {
    // Not worth more than a try.
  }
}

/** Downloads the APK and opens the Android installer. onProgress gets 0 to 1. */
export async function installUpdate(release: AppRelease, onProgress?: (share: number) => void) {
  const file = apkFile()
  if (file.exists) file.delete()
  const task = new DownloadTask(release.apkUrl, file)
  task.addListener('progress', ({ bytesWritten, totalBytes }) => {
    if (totalBytes > 0) onProgress?.(bytesWritten / totalBytes)
  })
  const apk = await task.downloadAsync()
  if (!apk) throw new Error('Download cancelled')
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: apk.contentUri,
    type: 'application/vnd.android.package-archive',
    flags: GRANT_READ_URI_PERMISSION,
  })
}
