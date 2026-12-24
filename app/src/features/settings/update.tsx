import type { AppRelease } from '@mxgi/app-kit/apk-update'
import { create } from 'zustand'
import { Button } from '@/components/ui/button'
import { apkUpdater, canSelfUpdate } from '@/lib/appUpdate'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'

/** Self update from GitHub releases (Android builds with a release number only). Shared by the start check and Settings. */
type UpdateState = { release: AppRelease | null; checking: boolean; progress: number | null; checked: boolean }

export const useUpdate = create<UpdateState>()(() => ({ release: null, checking: false, progress: null, checked: false }))

const TOAST_ID = 'app-update'

export async function checkForUpdate(): Promise<AppRelease | null> {
  if (!canSelfUpdate) return null
  useUpdate.setState({ checking: true })
  try {
    const release = await apkUpdater.find()
    useUpdate.setState({ release, checked: true })
    return release
  } catch {
    return null
  } finally {
    useUpdate.setState({ checking: false })
  }
}

/** Downloads with a progress toast and opens the Android installer. */
export async function installRelease(release: AppRelease) {
  const label = (share: number) => t(`Update wird geladen … ${Math.round(share * 100)} %`, `Downloading update … ${Math.round(share * 100)} %`)
  useUpdate.setState({ progress: 0 })
  toast.loading(label(0), { id: TOAST_ID, duration: Infinity })
  let shown = 0
  try {
    await apkUpdater.install(release, (share) => {
      useUpdate.setState({ progress: share })
      if (share - shown < 0.05 && share < 1) return
      shown = share
      toast.loading(label(share), { id: TOAST_ID, duration: Infinity })
    })
    toast.dismiss(TOAST_ID)
  } catch {
    toast.error(t('Das Update konnte nicht geladen werden.', 'The update could not be downloaded.'), { id: TOAST_ID })
  } finally {
    useUpdate.setState({ progress: null })
  }
}

/** On start: remove the last APK, then offer a newer release in a friendly toast (never blocking). */
export async function offerUpdateOnStart() {
  if (!canSelfUpdate) return
  apkUpdater.cleanup()
  const release = await checkForUpdate()
  if (!release) return
  toast(t(`Bunny Sip ${release.tag} ist da 🐰`, `Bunny Sip ${release.tag} is here 🐰`), {
    id: TOAST_ID,
    duration: 12_000,
    action: (
      <Button variant="secondary" size="sm" onPress={() => void installRelease(release)}>
        {t('Installieren', 'Install')}
      </Button>
    ),
  })
}
