import type { AppRelease } from '@mxgi/app-kit/apk-update'
import { create } from 'zustand'
import { Button } from '@/components/ui/button'
import { apkUpdater, canSelfUpdate } from '@/lib/appUpdate'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'

/** Self update from GitHub releases (Android builds with a release number only). Shared by the start check and Settings. ./update-banner.tsx shows the download. */
type UpdateState = { release: AppRelease | null; checking: boolean; checked: boolean }

export const useUpdate = create<UpdateState>()(() => ({ release: null, checking: false, checked: false }))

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
      <Button
        variant="secondary"
        size="sm"
        onPress={() => {
          toast.dismiss(TOAST_ID)
          void apkUpdater.download(release)
        }}
      >
        {t('Installieren', 'Install')}
      </Button>
    ),
  })
}
