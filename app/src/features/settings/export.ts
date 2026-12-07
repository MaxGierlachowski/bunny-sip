import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { Platform } from 'react-native'
import { calendarKey, entriesToCsv } from '@shared/index.ts'
import { t } from '@/lib/lang'
import { useApp } from '@/store'

/** Exports the drink log as CSV: the share sheet on phones, a download on web. Resolves false when nothing could be shared. */
export async function exportCsv(): Promise<boolean> {
  const { entries, settings } = useApp.getState()
  const csv = entriesToCsv(entries, settings.dayStart)
  const name = `bunny-sip-${calendarKey(new Date())}.csv`

  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: name })
    link.click()
    URL.revokeObjectURL(url)
    return true
  }

  const file = new File(Paths.cache, name)
  if (file.exists) file.delete()
  file.create()
  await file.write(csv)
  if (!(await Sharing.isAvailableAsync())) return false
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: t('Daten exportieren', 'Export data') })
  return true
}
