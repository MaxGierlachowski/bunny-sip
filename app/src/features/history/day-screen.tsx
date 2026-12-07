import { router } from 'expo-router'
import { ChevronLeft, CircleCheck, Plus } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { dayKey, entriesForDay, progress, totalsByDay } from '@shared/index.ts'
import { Button, Card, EdgeFade, EmptyState, Icon, ProgressBar, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { useApp } from '@/store'
import { EntryList } from '@/features/today/entry-list'
import { keyDate, longDate, volumeLabel } from '@/features/today/format'

/** One day: total against the goal, its drinks (edit, delete) and backfilling. */
export function DayScreen({ dayKey: key }: { dayKey: string }) {
  const insets = useSafeAreaInsets()
  const entries = useApp((s) => s.entries)
  const settings = useApp((s) => s.settings)
  const list = entriesForDay(entries, key, settings.dayStart)
  const total = totalsByDay(entries, settings.dayStart).get(key) ?? 0
  const reached = total >= settings.goalMl
  const isToday = key === dayKey(new Date(), settings.dayStart)
  const addPast = () => router.push({ pathname: '/drink', params: isToday ? {} : { day: key } })
  const back = () => (router.canGoBack() ? router.back() : router.replace('/history'))

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-2 px-3 py-2">
        <Button variant="ghost" size="icon" icon={ChevronLeft} accessibilityLabel={t('Zurück', 'Back')} onPress={back} haptic="select" />
        <Text variant="headline" accessibilityRole="header" className="flex-1 text-[19px] leading-[24px]">
          {longDate(keyDate(key))}
        </Text>
      </View>
      <View className="flex-1">
        <ScrollView contentContainerClassName="gap-5 px-5 pt-3" contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <Card
          accessible
          accessibilityLabel={t(
            `${volumeLabel(total, settings.units)} von ${volumeLabel(settings.goalMl, settings.units)}${reached ? ', Ziel erreicht' : ''}`,
            `${volumeLabel(total, settings.units)} of ${volumeLabel(settings.goalMl, settings.units)}${reached ? ', goal reached' : ''}`,
          )}
        >
          <View className="flex-row flex-wrap items-baseline gap-x-2">
            <Text variant="number">{volumeLabel(total, settings.units)}</Text>
            <Text variant="headline" className="text-muted-foreground">
              / {volumeLabel(settings.goalMl, settings.units)}
            </Text>
          </View>
          <ProgressBar value={progress(total, settings.goalMl)} color={reached ? 'mint' : 'water'} />
          {reached && (
            <View className="flex-row items-center gap-1.5">
              <Icon as={CircleCheck} size={18} color="mint" strokeWidth={2.75} />
              <Text variant="label" className="text-[15px]">
                {t('Ziel erreicht, eine Karotte!', 'Goal reached, one carrot!')}
              </Text>
            </View>
          )}
        </Card>

        {list.length ? (
          <EntryList entries={list} units={settings.units} />
        ) : (
          <Card>
            <EmptyState
              mood="sleepy"
              title={t('Hier ist noch nichts eingetragen', 'Nothing logged on this day')}
              message={t('Hast du etwas vergessen? Trag es einfach nach.', 'Forgot something? Just add it now.')}
            />
          </Card>
        )}
        <Button variant={list.length ? 'secondary' : 'primary'} icon={Plus} onPress={addPast}>
          {t('Getränk nachtragen', 'Add a drink')}
        </Button>
        </ScrollView>
        <EdgeFade fade={20} />
      </View>
    </View>
  )
}
