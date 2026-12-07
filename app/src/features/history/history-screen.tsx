import { router } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { activeEntries, dayKey, goalDayKeys } from '@shared/index.ts'
import { Card, EmptyState, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { useApp } from '@/store'
import { useNow } from '@/features/today/use-now'
import { MonthCard } from './month-card'
import { StatsCards } from './stats-cards'
import { WeekCard } from './week-card'

/** History tab: week bars, month calendar with carrot days and the stats. */
export function HistoryScreen() {
  const insets = useSafeAreaInsets()
  const now = useNow()
  const entries = useApp((s) => s.entries)
  const settings = useApp((s) => s.settings)
  const today = dayKey(now, settings.dayStart)
  const empty = activeEntries(entries).length === 0

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerClassName="gap-5 px-5" contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 32 }}>
      <View className="gap-1">
        <Text variant="display">{t('Verlauf', 'History')}</Text>
        <Text className="text-muted-foreground">{t('Jeder Schluck zählt, auch rückwirkend.', 'Every sip counts, even later.')}</Text>
      </View>
      {empty ? (
        <Card>
          <EmptyState
            title={t('Dein Verlauf startet mit dem ersten Schluck', 'Your history starts with your first sip')}
            message={t('Trag ein Getränk ein, dann wachsen hier deine Balken und Karotten.', 'Log a drink and your bars and carrots will grow here.')}
            actionLabel={t('Getränk eintragen', 'Log a drink')}
            onAction={() => router.push('/drink')}
          />
        </Card>
      ) : (
        <>
          <WeekCard entries={entries} settings={settings} today={today} />
          <StatsCards entries={entries} settings={settings} now={now} />
          <MonthCard goalDays={goalDayKeys(entries, settings)} today={today} />
        </>
      )}
    </ScrollView>
  )
}
