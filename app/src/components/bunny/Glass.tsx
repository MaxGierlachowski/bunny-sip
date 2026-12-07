import { useEffect, useRef } from 'react'
import { StyleSheet, useColorScheme, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { useThemeColors } from '@/theme/colors'
import { GLASS_ASPECT, mix, surfaceY } from './glassShape'
import { INK } from './shapes'
import { SkiaGlass } from './SkiaGlass'

export type GlassProps = {
  /** Today's progress, 0..1. Values above 1 show a full glass. */
  progress: number
  /** Width in dp; height is 1.22 x width. Default 180. */
  width?: number
  /** Liquid colour of the last drink (e.g. tea brown). Default: water blue. */
  liquidColor?: string | null
  /** Change this number to drop a water drop into the glass (the level then rises after it lands). */
  dropKey?: number
  /** Stop the moving water while the glass is off screen. */
  paused?: boolean
  /** Spoken description; default "Glass xx % full". */
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
}

/** Time a drop needs to fall into the glass. */
export const DROP_FALL_MS = 380

/**
 * A big glass whose water level is today's progress. The liquid (Skia) has two moving waves, a gradient and
 * rising bubbles; the level springs to new values. Reduce Motion: a flat, still surface.
 */
export function Glass({ progress, width = 180, liquidColor, dropKey, paused, accessibilityLabel, style }: GlassProps) {
  const colors = useThemeColors()
  const dark = useColorScheme() === 'dark'
  const height = Math.round(width * GLASS_ASPECT)
  const top = liquidColor ? mix(liquidColor, '#FFFFFF', 0.25) : colors.water
  const bottom = liquidColor ?? colors.waterDeep
  const percent = Math.round(Math.max(progress, 0) * 100)

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? `Glass ${percent} % full`}
      style={[{ width, height }, style]}
    >
      <SkiaGlass
        width={width}
        height={height}
        progress={progress}
        top={top}
        bottom={bottom}
        outline={dark ? '#E9DDE6' : INK}
        glassFill={dark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.75)'}
        shine={dark ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.8)'}
        splashKey={dropKey}
        paused={paused}
        levelDelay={dropKey === undefined ? 0 : DROP_FALL_MS}
      />
      {dropKey !== undefined && (
        <Drop dropKey={dropKey} x={width / 2} toY={surfaceY(width, height, progress)} size={width * 0.13} color={top} />
      )}
    </View>
  )
}

type DropProps = {
  /** Change this number to let one drop fall. */
  dropKey: number
  /** Horizontal centre of the drop in the parent. */
  x: number
  /** Where the drop lands (y in the parent). It starts above the parent. */
  toY: number
  size?: number
  color?: string
}

/**
 * A water drop that falls from above and disappears into the surface at `toY` whenever `dropKey` changes.
 * Position it inside a relative parent (Glass does). Nothing is shown with Reduce Motion.
 */
export function Drop({ dropKey, x, toY, size = 22, color = '#5AB4F5' }: DropProps) {
  const reduceMotion = useReducedMotion()
  const y = useSharedValue(0)
  const opacity = useSharedValue(0)
  const first = useRef(dropKey)

  useEffect(() => {
    if (dropKey === first.current || reduceMotion) return
    const start = -size * 3
    y.set(withSequence(withTiming(start, { duration: 0 }), withTiming(toY - size * 0.7, { duration: DROP_FALL_MS, easing: Easing.in(Easing.quad) })))
    opacity.set(withSequence(withTiming(1, { duration: 60 }), withTiming(1, { duration: DROP_FALL_MS - 100 }), withTiming(0, { duration: 90 })))
  }, [dropKey, reduceMotion, size, toY, y, opacity])

  const style = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ translateY: y.get() }] }))
  return (
    <Animated.View pointerEvents="none" style={[styles.drop, { left: x - size / 2, width: size, height: size * 1.3 }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 20 26">
        <Path d="M10 1C10 1 2 11.5 2 17C2 21.7 5.6 25 10 25C14.4 25 18 21.7 18 17C18 11.5 10 1 10 1Z" fill={color} stroke={INK} strokeWidth={1.6} />
        <Path d="M6.5 16.5C6.5 14.5 7.5 12.5 8.5 11.5" stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" opacity={0.8} />
      </Svg>
    </Animated.View>
  )
}

const styles = StyleSheet.create({ drop: { position: 'absolute', top: 0 } })
