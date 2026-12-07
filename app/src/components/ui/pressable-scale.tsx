import { Pressable, type GestureResponderEvent, type PressableProps } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated'
import { withUniwind } from 'uniwind'
import { haptic, type HapticKind } from '@/lib/haptics'
import { PRESS_SCALE, pressSpring } from '@/theme/motion'

const AnimatedPressable = withUniwind(Animated.createAnimatedComponent(Pressable))

export type PressableScaleProps = Omit<PressableProps, 'children'> & {
  className?: string
  children?: React.ReactNode
  /** Haptic played on press, `false` for none. Default 'tap'. */
  haptic?: HapticKind | false
  /** Scale while pressed. Default 0.96. */
  pressScale?: number
}

/**
 * Pressable that shrinks to 0.96 with a spring on the UI thread while pressed (feedback on press-in,
 * action on release). With Reduce Motion it dims instead of scaling.
 */
export function PressableScale({
  haptic: hapticKind = 'tap',
  pressScale = PRESS_SCALE,
  onPressIn,
  onPressOut,
  onPress,
  style,
  disabled,
  accessibilityRole = 'button',
  ...props
}: PressableScaleProps) {
  const reduceMotion = useReducedMotion()
  const pressed = useSharedValue(0)
  const animatedStyle = useAnimatedStyle(() => {
    const p = pressed.get()
    return reduceMotion ? { opacity: 1 - 0.25 * p } : { transform: [{ scale: 1 - (1 - pressScale) * p }] }
  })

  const press = (to: number) => pressed.set(withSpring(to, pressSpring))
  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole}
      // aria-* instead of accessibilityState: React Native maps both, react-native-web only the aria props.
      aria-disabled={!!disabled}
      disabled={disabled}
      pressRetentionOffset={16}
      onPressIn={(e: GestureResponderEvent) => {
        press(1)
        onPressIn?.(e)
      }}
      onPressOut={(e: GestureResponderEvent) => {
        press(0)
        onPressOut?.(e)
      }}
      onPress={(e: GestureResponderEvent) => {
        if (hapticKind) haptic[hapticKind]()
        onPress?.(e)
      }}
      style={[style as object, animatedStyle]}
      {...props}
    />
  )
}
