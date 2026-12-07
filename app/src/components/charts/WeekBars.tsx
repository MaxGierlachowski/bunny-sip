import { useState } from 'react'
import { Pressable, View, type LayoutChangeEvent } from 'react-native'
import Svg, { G, Line, Path, Rect } from 'react-native-svg'
import { Text } from '@/components/ui/text'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'
import { useThemeColors } from '@/theme/colors'

export type WeekDay = {
  /** Short axis label, e.g. "Mo". */
  label: string
  /** Value in the chart's unit (e.g. ml). */
  value: number
  /** Full spoken name, e.g. "Monday, December 7". Default: label. */
  spokenLabel?: string
  isToday?: boolean
}

type Props = {
  /** Seven days, oldest first. */
  days: WeekDay[]
  goal: number
  /** Formats values for the summary and bar labels, e.g. `(v) => formatVolume(v, units)`. */
  format?: (value: number) => string
  /** Chart height without the labels. Default 160. */
  height?: number
  onPressDay?: (index: number) => void
  /** Spoken title before the summary. Default "This week". */
  accessibilityLabel?: string
  className?: string
}

/**
 * Seven rounded bars with a dashed goal line. Goal days get a small carrot on top (not just colour),
 * today is highlighted in pink with a bold label. Axis text is hidden from screen readers; the chart is
 * summarised in one label and every bar is its own button when `onPressDay` is set.
 */
export function WeekBars({ days, goal, format = String, height = 160, onPressDay, accessibilityLabel = t('Diese Woche', 'This week'), className }: Props) {
  const colors = useThemeColors()
  const [width, setWidth] = useState(0)
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width))

  const max = Math.max(goal * 1.15, ...days.map((d) => d.value), 1)
  const top = 18
  const scale = (v: number) => ((height - top) * v) / max
  const slot = width / days.length
  const barW = Math.min(30, slot * 0.56)
  const goalY = height - scale(goal)
  const hits = days.filter((d) => d.value >= goal).length
  const reached = t(', Ziel erreicht', ', goal reached')
  const summary = `${accessibilityLabel}: ${t(`Ziel an ${hits} von ${days.length} Tagen erreicht`, `goal reached on ${hits} of ${days.length} days`)}. ${days
    .map((d) => `${d.spokenLabel ?? d.label} ${format(d.value)}`)
    .join(', ')}`

  return (
    <View className={cn('gap-2', className)} accessible={!onPressDay} accessibilityLabel={summary} onLayout={onLayout}>
      {width > 0 && (
        <View style={{ height }}>
          <Svg width={width} height={height} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {days.map((d, i) => {
              const h = Math.max(scale(d.value), d.value > 0 ? 6 : 0)
              const x = slot * i + (slot - barW) / 2
              const fill = d.isToday ? colors.primary : d.value >= goal ? colors.waterDeep : colors.water
              return (
                <G key={i}>
                  <Rect x={x} y={top} width={barW} height={height - top} rx={barW / 2} fill={colors.muted} />
                  {h > 0 && <Rect x={x} y={height - h} width={barW} height={h} rx={Math.min(barW / 2, h / 2)} fill={fill} />}
                  {d.value >= goal && <Carrot x={x + barW / 2} y={Math.max(height - h - 2, 14)} />}
                </G>
              )
            })}
            <Line x1={0} x2={width} y1={goalY} y2={goalY} stroke={colors.mutedForeground} strokeWidth={2} strokeDasharray="6 6" strokeLinecap="round" />
          </Svg>
          {onPressDay && (
            <View className="absolute inset-0 flex-row">
              {days.map((d, i) => (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  accessibilityLabel={`${d.spokenLabel ?? d.label}, ${format(d.value)}${d.value >= goal ? reached : ''}`}
                  onPress={() => {
                    haptic.select()
                    onPressDay(i)
                  }}
                  className="flex-1 rounded-chip active:bg-muted/60"
                />
              ))}
            </View>
          )}
        </View>
      )}
      <View className="flex-row" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {days.map((d, i) => (
          <Text key={i} variant="caption" className={cn('flex-1 text-center', d.isToday && 'font-sans-extrabold text-foreground')}>
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  )
}

/** Tiny carrot badge, centred at x with its tip at y. */
function Carrot({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x - 6} ${y - 14})`}>
      <Path d="M6 14L2.2 5.6C1.6 4.2 2.6 2.6 4.1 2.6H7.9C9.4 2.6 10.4 4.2 9.8 5.6Z" fill="#FF9F43" stroke="#3B2F3A" strokeWidth={1.3} strokeLinejoin="round" />
      <Path d="M4.6 2.4C4.2 1.4 4.8 0.6 5.6 0.6M7.4 2.4C7.8 1.4 7.2 0.6 6.4 0.6" stroke="#5CC98F" strokeWidth={1.4} strokeLinecap="round" fill="none" />
    </G>
  )
}
