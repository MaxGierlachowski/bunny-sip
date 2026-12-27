import { useUpdateProgress } from '@mxgi/app-kit/native'
import { X } from 'lucide-react-native'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, ProgressBar, Text } from '@/components/ui'
import { apkUpdater, canSelfUpdate } from '@/lib/appUpdate'
import { t } from '@/lib/lang'
import { storeUpdater } from '@/lib/storeUpdate'

/** A copy updates either itself or through its store. */
const updater = canSelfUpdate ? apkUpdater : storeUpdater

/** Height of Android's bottom navigation above the system inset. */
const TAB_BAR = 80
const HEIGHT = 72

/** Room the tabs leave for the banner, so it covers nothing. */
export const useUpdateBannerSpace = () => (useUpdateProgress(updater) ? HEIGHT + 12 : 0)

/** Above the tab bar from the accepted update to its installation. Android only, iOS reports no progress (docs/updates.md). */
export function UpdateBanner() {
  const insets = useSafeAreaInsets()
  const progress = useUpdateProgress(updater)
  if (!progress) return null
  const { phase, percent } = progress
  const failed = phase === 'failed'
  const title = {
    downloading: t('Update wird geladen', 'Downloading update'),
    ready: t('Update bereit', 'Update ready'),
    installing: t('Update wird installiert', 'Installing update'),
    failed: t('Update fehlgeschlagen', 'Update failed'),
  }[phase]
  return (
    <View
      className="absolute inset-x-4 flex-row items-center gap-3 rounded-card border border-border bg-card pl-4 pr-3"
      style={{ bottom: TAB_BAR + insets.bottom + 8, height: HEIGHT, elevation: 6 }}
    >
      <View className="flex-1 gap-2">
        <View className="flex-row justify-between gap-2">
          <Text variant="label" accessibilityLiveRegion="polite" numberOfLines={1} className="flex-1">
            {title}
          </Text>
          {phase === 'downloading' && percent !== null && (
            <Text variant="label" className="text-muted-foreground">
              {percent} %
            </Text>
          )}
        </View>
        {phase === 'downloading' && <ProgressBar value={(percent ?? 0) / 100} accessibilityLabel={title} className="h-2" />}
      </View>
      {(phase === 'ready' || failed) && (
        <Button size="sm" onPress={() => void updater.proceed()}>
          {failed ? t('Erneut', 'Retry') : t('Installieren', 'Install')}
        </Button>
      )}
      {failed && <Button size="icon" variant="ghost" icon={X} accessibilityLabel={t('Schließen', 'Close')} onPress={updater.close} />}
    </View>
  )
}
