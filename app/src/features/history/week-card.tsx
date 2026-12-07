import { router } from 'expo-router'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { Directions, GestureDetector, useFlingGesture, useSimultaneousGestures } from 'react-native-gesture-handler'
import { addDays, averagePerDay, weekSummary, type DrinkEntry, type Settings } from '@shared/index.ts'
import { WeekBars } from '@/components/charts/WeekBars'
import { Button, Card, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { keyDate, locale, longDate, volumeLabel } from '@/features/today/format'

type Props = { entries: DrinkEntry[]; settings: Settings; today: string }

/** Seven bars with the goal line; arrows or a swipe move between weeks, a bar opens its day. */
export function WeekCard({ entries, settings, today }: Props) {
  const [offset, setOffset] = useState(0)
  const go = (dir: 1 | -1) => setOffset((o) => Math.min(0, o + dir))
  const next = useFlingGesture({ direction: Directions.LEFT, runOnJS: true, onActivate: () => go(1) })
  const previous = useFlingGesture({ direction: Directions.RIGHT, runOnJS: true, onActivate: () => go(-1) })
  const swipe = useSimultaneousGestures(next, previous)

  const week = weekSummary(entries, settings, addDays(today, offset * 7))
  const past = week.days.filter((d) => d.key <= today)
  const average = averagePerDay(entries, settings.dayStart, past.map((d) => d.key))
  const goalDays = past.filter((d) => d.reached).length
  const first = keyDate(week.days[0].key)
  const last = keyDate(week.days[6].key)
  const range = `${first.toLocaleDateString(locale, { day: 'numeric', month: 'short' })} – ${last.toLocaleDateString(locale, { day: 'numeric', month: 'short' })}`
  const title = offset === 0 ? t('Diese Woche', 'This week') : offset === -1 ? t('Letzte Woche', 'Last week') : range

  return (
    <Card className="gap-4">
      <View className="flex-row items-center gap-2">
        <Button variant="secondary" size="icon" icon={ChevronLeft} accessibilityLabel={t('Vorherige Woche', 'Previous week')} onPress={() => go(-1)} haptic="select" />
        <View className="flex-1 items-center">
          <Text variant="headline" accessibilityRole="header" className="text-center">
            {title}
          </Text>
          <Text variant="caption" className="text-center">
            {range}
          </Text>
        </View>
        <Button
          variant="secondary"
          size="icon"
          icon={ChevronRight}
          accessibilityLabel={t('Nächste Woche', 'Next week')}
          onPress={() => go(1)}
          disabled={offset === 0}
          haptic="select"
        />
      </View>
      <Text className="text-center text-[15px] leading-[21px]">
        {t('Ø ', 'Avg ')}
        <Text className="font-sans-extrabold">{volumeLabel(average, settings.units)}</Text>
        {t(' pro Tag · Ziel an ', ' a day · goal on ')}
        <Text className="font-sans-extrabold">{goalDays}</Text>
        {t(` von ${past.length} Tagen`, ` of ${past.length} days`)}
      </Text>
      <GestureDetector gesture={swipe}>
        {/* Reaches into the card padding, so the 7 tappable columns stay 48 dp wide on a 393 dp phone. */}
        <View className="-mx-3">
          <WeekBars
            days={week.days.map((d) => ({
              label: keyDate(d.key).toLocaleDateString(locale, { weekday: 'short' }).replace('.', ''),
              spokenLabel: longDate(keyDate(d.key)),
              value: d.ml,
              isToday: d.key === today,
            }))}
            goal={settings.goalMl}
            format={(v) => volumeLabel(v, settings.units)}
            accessibilityLabel={title}
            onPressDay={(i) => week.days[i].key <= today && router.push({ pathname: '/day/[key]', params: { key: week.days[i].key } })}
          />
        </View>
      </GestureDetector>
    </Card>
  )
}
