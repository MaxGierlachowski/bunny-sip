import { useSegments } from 'expo-router'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { AppState, Keyboard, Linking, View } from 'react-native'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { Button, Sheet, Text } from '@/components/ui'
import { useOpenSheets } from '@/components/ui/sheet'
import { t } from '@/lib/lang'
import { onPlayUpdateDownloaded, restartIntoPlayUpdate, startPlayUpdate } from '@/lib/playUpdate'
import { findStoreUpdate, isSnoozed, updateUrl, withAsked, type Asked, type UpdateOffer } from '@/lib/storeUpdate'
import { useApp } from '@/store'
import { storage } from '@/store/storage'

/** Update prompt of store builds (docs/updates.md). The GitHub APK uses ./update.tsx instead. */
const CHECK_GAP_MS = 10 * 60_000
/** Lets a closing sheet or screen finish its animation first. */
const SETTLE_MS = 800

/** Found, but not shown yet. */
export const useUpdateOffer = create<{ offer: UpdateOffer | null }>()(() => ({ offer: null }))
export const useAskedUpdates = create<{ asked: Asked }>()(persist(() => ({ asked: {} as Asked }), { name: 'bunny-sip-store-update', storage }))

const ignore = () => undefined

async function offerUpdate(offer: UpdateOffer | null) {
  if (!useAskedUpdates.persist.hasHydrated()) await useAskedUpdates.persist.rehydrate()
  useUpdateOffer.setState({ offer: offer && !isSnoozed(useAskedUpdates.getState().asked, offer) ? offer : null })
}

/** Checks on start and on every return to the app. Stays silent offline and on errors; the next return tries again. */
export function startStoreUpdates(): () => void {
  let checkedAt = 0
  let checking = false
  const check = async () => {
    if (checking || Date.now() - checkedAt < CHECK_GAP_MS) return
    checking = true
    try {
      await offerUpdate(await findStoreUpdate())
      checkedAt = Date.now()
    } catch {
      // Offline, or this copy does not come from the store.
    } finally {
      checking = false
    }
  }
  void check()
  const appState = AppState.addEventListener('change', (state) => state === 'active' && void check())
  const stopDownloads = onPlayUpdateDownloaded(() => void offerUpdate({ kind: 'restart', version: '' }))
  return () => {
    appState.remove()
    stopDownloads()
  }
}

const subscribeKeyboard = (changed: () => void) => {
  const subs = [Keyboard.addListener('keyboardDidShow', changed), Keyboard.addListener('keyboardDidHide', changed)]
  return () => subs.forEach((sub) => sub.remove())
}
const subscribeAppState = (changed: () => void) => {
  const sub = AppState.addEventListener('change', changed)
  return () => sub.remove()
}

// Right after the start the state may still be unknown, which counts as here.
const isAway = () => AppState.currentState === 'background' || AppState.currentState === 'inactive'

/** True while the user looks at one of the tabs with no sheet, form, onboarding or keyboard open. */
function useQuiet() {
  const onTabs = useSegments()[0] === '(tabs)'
  const onboarded = useApp((s) => s.onboarded)
  const openSheets = useOpenSheets()
  const typing = useSyncExternalStore(subscribeKeyboard, Keyboard.isVisible, () => false)
  const away = useSyncExternalStore(subscribeAppState, isAway, () => false)
  return onTabs && onboarded && openSheets === 0 && !typing && !away
}

const accept = ({ kind }: UpdateOffer) => {
  if (kind === 'restart') restartIntoPlayUpdate().catch(ignore)
  else if (kind !== 'play') Linking.openURL(updateUrl(kind)).catch(ignore)
}

/** Shows a found update once the app is quiet: Google's own dialog for Play, a sheet for everything else. */
export function StoreUpdatePrompt() {
  const offer = useUpdateOffer((s) => s.offer)
  const quiet = useQuiet()
  const [shown, setShown] = useState<UpdateOffer | null>(null)

  useEffect(() => {
    if (!offer || !quiet || shown) return
    const timer = setTimeout(() => {
      useUpdateOffer.setState({ offer: null })
      useAskedUpdates.setState((s) => ({ asked: withAsked(s.asked, offer) }))
      if (offer.kind === 'play') startPlayUpdate().catch(ignore)
      else setShown(offer)
    }, SETTLE_MS)
    return () => clearTimeout(timer)
  }, [offer, quiet, shown])

  if (!shown) return null
  const restart = shown.kind === 'restart'
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && setShown(null)}
      title={restart ? t('Update geladen', 'Update downloaded') : t('Update verfügbar', 'Update available')}
      closeLabel={t('Später', 'Later')}
      footer={(close) => (
        <View className="flex-row gap-3">
          <Button variant="secondary" className="flex-1" onPress={() => close()}>
            {t('Später', 'Later')}
          </Button>
          <Button className="flex-1" onPress={() => close(() => accept(shown))}>
            {restart ? t('Neu starten', 'Restart') : t('Aktualisieren', 'Update')}
          </Button>
        </View>
      )}
    >
      <Text className="text-center font-sans-semibold text-[15px] leading-[21px] text-muted-foreground">{description(shown)}</Text>
    </Sheet>
  )
}

function description({ kind, version }: UpdateOffer) {
  if (kind === 'restart') return t('Starte Bunny Sip neu, um das Update zu installieren.', 'Restart Bunny Sip to install the update.')
  if (kind === 'testflight') return t(`Build ${version} von Bunny Sip wartet in TestFlight auf dich.`, `Build ${version} of Bunny Sip is waiting for you in TestFlight.`)
  return t(`Bunny Sip ${version} wartet im App Store auf dich.`, `Bunny Sip ${version} is waiting for you in the App Store.`)
}
