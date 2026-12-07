import { CloudCheck, CloudOff, RefreshCw, TriangleAlert } from 'lucide-react-native'
import { Button, ListRow } from '@/components/ui'
import { formatWhen } from '@/features/settings/parts'
import { t } from '@/lib/lang'
import { syncNow, useSync } from '@/lib/sync'

/** "Synced today, 14:32" with a Sync now button. Problems are a quiet status, never an alert (HIG 4.7). */
export function SyncRow() {
  const { status, lastSyncedAt } = useSync()
  const syncing = status === 'syncing'
  const last = lastSyncedAt ? t(`Zuletzt ${formatWhen(lastSyncedAt)}`, `Last synced ${formatWhen(lastSyncedAt)}`) : t('Noch nicht synchronisiert', 'Not synced yet')
  const subtitle =
    status === 'offline'
      ? t('Offline. Wird synchronisiert, sobald du wieder online bist.', "Offline. Will sync when you're back online.")
      : status === 'error'
        ? t('Synchronisieren hat nicht geklappt. Versuch es gleich nochmal.', "Sync didn't work. Try again in a moment.")
        : syncing
          ? t('Synchronisiere …', 'Syncing …')
          : last
  return (
    <ListRow
      icon={status === 'offline' ? CloudOff : status === 'error' ? TriangleAlert : CloudCheck}
      iconColor={status === 'error' ? 'destructive' : 'waterDeep'}
      title={t('Synchronisieren', 'Sync')}
      subtitle={subtitle}
      trailing={
        <Button
          variant="secondary"
          size="icon"
          icon={RefreshCw}
          loading={syncing}
          accessibilityLabel={t('Jetzt synchronisieren', 'Sync now')}
          onPress={() => void syncNow()}
        />
      }
    />
  )
}
