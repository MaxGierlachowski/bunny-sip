import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { EmptyState } from '@/components/ui'
import { t } from '@/lib/lang'
import { useApp } from '@/store'
import { DrinkForm } from './drink-form'

/** Edit sheet for one entry; a friendly note when it was deleted meanwhile (for example on another device). */
export function EditEntry({ id }: { id: string }) {
  const live = useApp((s) => s.entries.find((e) => e.id === id && !e.deletedAt))
  // Keep showing the form while the sheet closes after a delete.
  const [opened] = useState(live)
  const entry = live ?? opened
  if (!entry) {
    return (
      <View className="flex-1 justify-center bg-card">
        <EmptyState
          title={t('Eintrag nicht gefunden', 'Drink not found')}
          message={t('Er wurde vielleicht schon gelöscht.', 'It may have been deleted already.')}
          actionLabel={t('Zurück', 'Go back')}
          onAction={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      </View>
    )
  }
  return <DrinkForm key={entry.id} entry={entry} />
}
