import { Pressable, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { Text } from '@/components/ui/text'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'

type Props = {
  /** Any date inside the month to show. */
  month: Date
  /** Days that reached the goal, as local 'YYYY-MM-DD' keys. */
  goalDays: Iterable<string>
  /** Today as 'YYYY-MM-DD' (gets a pink ring). Days after it are dimmed. */
  today?: string
  onPressDay?: (day: string) => void
  /** 1 = Monday (default), 0 = Sunday. */
  weekStartsOn?: 0 | 1
  /** Locale for weekday letters and spoken dates, e.g. 'de-DE'. Default: device. */
  locale?: string
  className?: string
}

const pad = (n: number) => String(n).padStart(2, '0')
/** Local 'YYYY-MM-DD' key of a date. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/**
 * Month grid. Goal days show a little carrot (shape, not only colour), today has a pink ring.
 * Each day is a 44 dp+ button with a full spoken date when `onPressDay` is set.
 */
export function MonthCalendar({ month, goalDays, today, onPressDay, weekStartsOn = 1, locale, className }: Props) {
  const goals = new Set(goalDays)
  const year = month.getFullYear()
  const m = month.getMonth()
  const daysInMonth = new Date(year, m + 1, 0).getDate()
  const lead = (new Date(year, m, 1).getDay() - weekStartsOn + 7) % 7
  const cells: (Date | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, m, i + 1)),
  ]
  while (cells.length % 7) cells.push(null)
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
  // 2024-01-07 is a Sunday.
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 7 + weekStartsOn + i).toLocaleDateString(locale, { weekday: 'narrow' }))

  return (
    <View className={cn('gap-1', className)}>
      <View className="flex-row" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {weekdays.map((w, i) => (
          <Text key={i} variant="caption" className="flex-1 text-center">
            {w}
          </Text>
        ))}
      </View>
      {weeks.map((week, i) => (
        <View key={i} className="flex-row">
          {week.map((date, j) =>
            date ? (
              <Day key={j} date={date} goal={goals.has(dayKey(date))} today={today} locale={locale} onPress={onPressDay} />
            ) : (
              <View key={j} className="flex-1" />
            ),
          )}
        </View>
      ))}
    </View>
  )
}

function Day({ date, goal, today, locale, onPress }: { date: Date; goal: boolean; today?: string; locale?: string; onPress?: (day: string) => void }) {
  const key = dayKey(date)
  const isToday = key === today
  const future = !!today && key > today
  const spoken = `${date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}${goal ? t(', Ziel erreicht', ', goal reached') : ''}${isToday ? t(', heute', ', today') : ''}`
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={spoken}
      disabled={!onPress}
      onPress={() => {
        haptic.select()
        onPress?.(key)
      }}
      className="min-h-12 flex-1 items-center justify-center rounded-chip active:bg-muted"
    >
      <View className={cn('size-9 items-center justify-center rounded-full', isToday && 'border-[2.5px] border-primary', goal && 'bg-secondary')}>
        <Text
          variant="body"
          className={cn('text-[15px] leading-[18px]', (goal || isToday) && 'font-sans-extrabold', future && 'text-muted-foreground opacity-60')}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {date.getDate()}
        </Text>
      </View>
      <View className="h-3 items-center justify-center">{goal && <CarrotMark />}</View>
    </Pressable>
  )
}

function CarrotMark() {
  return (
    <Svg width={12} height={12} viewBox="0 0 12 14">
      <Path
        d="M6 13.4L2.2 5.6C1.6 4.2 2.6 2.6 4.1 2.6H7.9C9.4 2.6 10.4 4.2 9.8 5.6Z"
        fill="#FF9F43"
        stroke="#3B2F3A"
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
      <Path d="M4.6 2.4C4.2 1.4 4.8 0.6 5.6 0.6M7.4 2.4C7.8 1.4 7.2 0.6 6.4 0.6" stroke="#5CC98F" strokeWidth={1.4} strokeLinecap="round" fill="none" />
    </Svg>
  )
}
