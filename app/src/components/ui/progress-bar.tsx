import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { cn } from '@/lib/utils'
import { useThemeColors, type ColorName } from '@/theme/colors'
import { spring } from '@/theme/motion'

type Props = {
  /** 0..1, values above 1 show a full bar. */
  value: number
  /** Fill colour token. Default 'water'. */
  color?: ColorName
  /** Spoken label, e.g. "Today". The value is announced as a percentage. */
  accessibilityLabel?: string
  className?: string
}

/** Rounded progress bar; the fill springs to new values. */
export function ProgressBar({ value, color = 'water', accessibilityLabel, className }: Props) {
  const colors = useThemeColors()
  const clamped = Math.min(Math.max(value, 0), 1)
  const fill = useSharedValue(clamped)
  useEffect(() => {
    fill.set(withSpring(clamped, { ...spring, overshootClamping: true }))
  }, [clamped, fill])
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }))

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      className={cn('h-3 w-full overflow-hidden rounded-full bg-muted', className)}
    >
      <Animated.View className="absolute inset-y-0 left-0 rounded-full" style={[{ backgroundColor: colors[color] }, fillStyle]} />
    </View>
  )
}
