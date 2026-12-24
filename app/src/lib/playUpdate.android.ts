import { addUpdateListener, checkForUpdate, completeUpdate, startUpdate } from 'expo-in-app-updates'
import type { PlayUpdate } from './playUpdate'

/** Google Play's in-app updates, flexible flow. Everything rejects when Play did not install this copy. */
export async function findPlayUpdate(): Promise<PlayUpdate | null> {
  const info = await checkForUpdate()
  const versionCode = info.storeVersion ?? ''
  if (info.readyToInstall) return { state: 'downloaded', versionCode }
  if (info.updateAvailable && info.flexibleAllowed) return { state: 'available', versionCode }
  return null
}

/** Shows Google's own dialog; after a yes Play downloads in the background. autoComplete would restart the app unasked. */
export async function startPlayUpdate() {
  await startUpdate(false, { autoComplete: false })
}

/** Installs the downloaded update, which restarts the app. */
export async function restartIntoPlayUpdate() {
  await completeUpdate()
}

export const onPlayUpdateDownloaded = (listener: () => void) => addUpdateListener('updateDownloaded', listener)
