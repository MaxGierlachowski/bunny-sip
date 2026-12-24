/** Google Play's in-app updates exist only on Android (playUpdate.android.ts). */
export type PlayUpdate = { state: 'available' | 'downloaded'; versionCode: string }

export const findPlayUpdate = async (): Promise<PlayUpdate | null> => null
export const startPlayUpdate = async () => {}
export const restartIntoPlayUpdate = async () => {}
/** Calls back once a download has finished; returns the unsubscribe function. */
export const onPlayUpdateDownloaded = (_listener: () => void) => () => {}
