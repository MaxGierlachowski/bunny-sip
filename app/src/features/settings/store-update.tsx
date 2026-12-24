import { useUpdatePrompt } from '@mxgi/app-kit/native'
import type { UpdateOffer } from '@mxgi/app-kit/updates'
import { useSegments } from 'expo-router'
import { View } from 'react-native'
import { Button, Sheet, Text } from '@/components/ui'
import { useOpenSheets } from '@/components/ui/sheet'
import { t } from '@/lib/lang'
import { storeUpdater } from '@/lib/storeUpdate'
import { useApp } from '@/store'

/**
 * Update prompt of store builds (docs/updates.md). Waits until one of the tabs is in front with no sheet, form or
 * onboarding open. The GitHub APK uses ./update.tsx instead.
 */
export function StoreUpdatePrompt() {
  const onTabs = useSegments()[0] === '(tabs)'
  const onboarded = useApp((s) => s.onboarded)
  const openSheets = useOpenSheets()
  const { asking, accept, dismiss } = useUpdatePrompt(storeUpdater, { enabled: true, calm: onTabs && onboarded && openSheets === 0 })

  if (!asking) return null
  const restart = asking.kind === 'restart'
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && dismiss()}
      title={restart ? t('Update geladen', 'Update downloaded') : t('Update verfügbar', 'Update available')}
      closeLabel={t('Später', 'Later')}
      footer={(close) => (
        <View className="flex-row gap-3">
          <Button variant="secondary" className="flex-1" onPress={() => close()}>
            {t('Später', 'Later')}
          </Button>
          <Button className="flex-1" onPress={() => close(() => void accept())}>
            {restart ? t('Neu starten', 'Restart') : t('Aktualisieren', 'Update')}
          </Button>
        </View>
      )}
    >
      <Text className="text-center font-sans-semibold text-[15px] leading-[21px] text-muted-foreground">{description(asking)}</Text>
    </Sheet>
  )
}

function description({ kind, source, version, build }: UpdateOffer) {
  if (kind === 'restart') return t('Starte Bunny Sip neu, um das Update zu installieren.', 'Restart Bunny Sip to install the update.')
  if (source === 'play') return t('Eine neue Version von Bunny Sip wartet bei Google Play auf dich.', 'A new version of Bunny Sip is waiting for you on Google Play.')
  if (source === 'testflight')
    return t(`Bunny Sip ${version} (${build}) wartet in TestFlight auf dich.`, `Bunny Sip ${version} (${build}) is waiting for you in TestFlight.`)
  return t(`Bunny Sip ${version} wartet im App Store auf dich.`, `Bunny Sip ${version} is waiting for you in the App Store.`)
}
