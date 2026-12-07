import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { dayKey, drinkInfo, entriesForDay, todayStats, type BunnyStatus, type DrinkEntry } from '@shared/index.ts'
import { BunnyScene } from '@/components/bunny/BunnyScene'
import { Confetti } from '@/components/bunny/Confetti'
import { Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { useApp } from '@/store'
import { EntryList } from './entry-list'
import { longDate, volumeLabel } from './format'
import { QuickAdd } from './quick-add'
import { TodayProgress } from './today-progress'
import { useAchievementToasts, useGoalCelebration } from './use-moments'
import { useNow } from './use-now'

/** Today tab: greeting, bunny and glass, the numbers, one-tap cups and today's drinks. */
export function TodayScreen() {
  const insets = useSafeAreaInsets()
  const now = useNow()
  const entries = useApp((s) => s.entries)
  const settings = useApp((s) => s.settings)
  const celebratedDay = useApp((s) => s.celebratedDay)

  const stats = todayStats(entries, settings, now)
  const today = entriesForDay(entries, stats.dayKey, settings.dayStart).reverse()
  const logKey = loggedToday(entries, stats.dayKey, settings.dayStart)
  useGoalCelebration(stats)
  useAchievementToasts(now)

  const name = settings.bunnyName || 'Hops'
  const sceneLabel = `${moodLine(stats.status, name)} ${t('Glas', 'Glass')}: ${volumeLabel(stats.drankMl, settings.units)} / ${volumeLabel(stats.goalMl, settings.units)}`

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerClassName="gap-6 px-5"
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 32 }}
    >
      <View className="gap-1">
        <Text variant="caption" className="uppercase tracking-wider">
          {longDate(now)}
        </Text>
        <Text variant="title">{greeting(now)}</Text>
        <Text className="text-muted-foreground">{moodLine(stats.status, name)}</Text>
      </View>

      <View className="gap-4">
        <View className="-mt-4">
          <BunnyScene
            progress={stats.progress}
            mood={stats.status}
            outfit={settings.outfit}
            hopKey={logKey}
            dropKey={logKey}
            liquidColor={today[0] ? drinkInfo(today[0].drink).color : null}
            accessibilityLabel={sceneLabel}
          />
          <Confetti trigger={celebratedDay ? Date.parse(celebratedDay) : 0} />
        </View>
        <TodayProgress stats={stats} units={settings.units} name={name} />
      </View>

      <QuickAdd cups={settings.cups} units={settings.units} />

      <View className="gap-3">
        <View className="flex-row items-center justify-between gap-3">
          <Text variant="headline" accessibilityRole="header" className="text-[20px] leading-[26px]">
            {t('Heute getrunken', 'Today’s drinks')}
          </Text>
          {today.length > 0 && <Text variant="caption">{today.length === 1 ? t('1 Getränk', '1 drink') : t(`${today.length} Getränke`, `${today.length} drinks`)}</Text>}
        </View>
        {today.length ? (
          <EntryList entries={today} units={settings.units} />
        ) : (
          <View className="items-center gap-1 rounded-card border-2 border-dashed border-border px-6 py-7">
            <Text variant="headline" className="text-center">
              {t('Noch kein Schluck heute', 'No sips yet today')}
            </Text>
            <Text variant="caption" className="text-center text-[15px] leading-[21px]">
              {t(`Tippe oben auf ein Glas, ${name} ist bereit, wenn du es bist.`, `Tap a cup above, ${name} is ready when you are.`)}
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  )
}

/** Count of drinks ever logged into today, tombstones included, so it only grows: it drives the hop and the drop. */
function loggedToday(entries: DrinkEntry[], key: string, dayStart: string) {
  return entries.filter((e) => dayKey(new Date(e.loggedAt), dayStart) === key).length
}

function greeting(now: Date) {
  const h = now.getHours()
  if (h >= 4 && h < 11) return t('Guten Morgen!', 'Good morning!')
  if (h >= 11 && h < 17) return t('Hallo!', 'Hello!')
  if (h >= 17 && h < 22) return t('Guten Abend!', 'Good evening!')
  return t('Hallo, Nachteule!', 'Hi, night owl!')
}

function moodLine(status: BunnyStatus, name: string) {
  switch (status) {
    case 'sleepy':
      return t(`${name} reibt sich noch die Augen.`, `${name} is still rubbing their eyes.`)
    case 'thirsty':
      return t(`${name} hätte gern einen Schluck.`, `${name} would love a sip.`)
    case 'celebrating':
      return t(`${name} feiert mit dir!`, `${name} is celebrating with you!`)
    default:
      return t(`${name} ist gut gelaunt.`, `${name} is in a happy mood.`)
  }
}
