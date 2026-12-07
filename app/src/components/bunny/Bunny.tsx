import { useEffect, useRef } from 'react'
import { StyleSheet, useColorScheme, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, { G, Path } from 'react-native-svg'
import { spring } from '@/theme/motion'
import * as art from './shapes'
import type { Mood, Outfit, Shape } from './shapes'

export type { Fur, Mood, Outfit } from './shapes'
export { EPIC_OUTFITS, FURS, MOODS, OUTFITS } from './shapes'

export type BunnyProps = {
  mood: Mood
  /** One of OUTFITS (e.g. 'scarf', 'party-hat', 'wizard') or null; unknown ids draw no outfit. */
  outfit?: Outfit | string | null
  /** One of FURS ('snow', 'caramel', 'cloud', 'cocoa'); snow for null or unknown ids. */
  fur?: string | null
  /** Width in dp; the height is 1.16 x width. Default 160. */
  size?: number
  /** Change this number to make the bunny hop once (e.g. increment it after each log). */
  hopKey?: number
  /** Draw the soft ground shadow. Default true (BunnyScene draws its own). */
  shadow?: boolean
  /** Hide from screen readers when the mood is already said in text nearby. */
  decorative?: boolean
  /** Overrides the spoken mood description. */
  accessibilityLabel?: string
  /** Stop the idle loops (breathing, blinks, twitches) while the bunny is off screen. Hops still play. */
  paused?: boolean
  style?: StyleProp<ViewStyle>
}

/** Default spoken description per mood (English; pass accessibilityLabel to localise). */
export const moodLabel: Record<Mood, string> = {
  sleepy: 'Bunny is sleepy',
  thirsty: 'Bunny is a little thirsty',
  happy: 'Bunny is happy',
  celebrating: 'Bunny is celebrating',
}

type AnimatedViewStyle = React.ComponentProps<typeof Animated.View>['style']

/** Height / width of the bunny view. */
export const BUNNY_ASPECT = art.VIEW_H / art.VIEW_W

const EASE = Easing.bezier(0.45, 0, 0.55, 1)
const origin = (x: number, y: number) => `${(x / art.VIEW_W) * 100}% ${((y - art.VIEW_Y) / art.VIEW_H) * 100}%`

/**
 * The Bunny Sip mascot: layered SVG artwork (shapes.ts) animated on the UI thread with Reanimated.
 * Idle: breathing, random blinks (3 to 6 s), ear twitches, mood extras (z's, sweat drop, sparkles), epic outfit twinkle.
 * Mood changes crossfade the face and swing the ears. Reduce Motion: a still bunny, no loops, no hop.
 */
export function Bunny({ mood, outfit, fur, size = 160, hopKey = 0, shadow = true, decorative, paused = false, accessibilityLabel, style }: BunnyProps) {
  const colors = art.furPalette(fur, useColorScheme() === 'dark' ? 'dark' : 'light')
  const reduceMotion = useReducedMotion()
  const clothes = art.outfit(isOutfit(outfit) ? outfit : null)
  const hop = useHop(hopKey, reduceMotion)
  // Idle loops stop with Reduce Motion and while paused.
  const still = reduceMotion || paused
  const breath = useLoop(!still, 1700)
  // Epic outfits bring sparkles that twinkle softly.
  const twinkle = useLoop(!still && clothes.sparkles.length > 0, 1100)

  const hopStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -hop.lift.get() * size * 0.16 }, { scaleY: hop.squash.get() }, { scaleX: 2 - hop.squash.get() }],
  }))
  const breathStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: 1 + 0.018 * breath.get() }, { scaleX: 1 - 0.006 * breath.get() }],
  }))
  const shadowStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - 0.3 * hop.lift.get() }], opacity: 1 - 0.4 * hop.lift.get() }))
  const twinkleStyle = useAnimatedStyle(() => ({ opacity: 1 - 0.6 * twinkle.get() }))

  return (
    <View
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : 'image'}
      accessibilityLabel={decorative ? undefined : (accessibilityLabel ?? moodLabel[mood])}
      aria-hidden={decorative}
      pointerEvents="none"
      style={[{ width: size, height: size * BUNNY_ASPECT }, style]}
    >
      {shadow && <Layer shapes={[{ d: art.SHADOW, fill: '#3B2F3A', opacity: 0.1 }]} style={[shadowStyle, { transformOrigin: origin(100, 211) }]} />}
      <Animated.View style={[StyleSheet.absoluteFill, hopStyle, { transformOrigin: origin(100, 214) }]}>
        <Animated.View style={[StyleSheet.absoluteFill, breathStyle, { transformOrigin: origin(100, 214) }]}>
          <Layer shapes={clothes.back} />
          <Layer shapes={art.tail(colors)} />
          {mood === 'celebrating' && (
            <Animated.View key="paws-up" entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={StyleSheet.absoluteFill}>
              <Layer shapes={art.pawsUp(colors)} />
            </Animated.View>
          )}
          <Ear side="left" mood={mood} colors={colors} reduceMotion={still} />
          <Ear side="right" mood={mood} colors={colors} reduceMotion={still} />
          <Layer shapes={art.body(colors)} />
          <Layer shapes={clothes.neck} />
          <Layer shapes={art.head(colors)} />
          <Animated.View key={mood} entering={FadeIn.duration(250)} exiting={FadeOut.duration(200)} style={StyleSheet.absoluteFill}>
            {mood !== 'celebrating' && <Layer shapes={art.pawsDown(colors)} />}
            <Layer shapes={art.face(mood)} />
            <Eyes mood={mood} reduceMotion={still} />
            <Layer shapes={clothes.front} />
            {art.moodExtras(mood).map((shapes, i) => (
              <Extra key={i} index={i} mood={mood} shapes={shapes} reduceMotion={still} />
            ))}
          </Animated.View>
          <Layer shapes={clothes.sparkles} style={twinkleStyle} />
        </Animated.View>
      </Animated.View>
    </View>
  )
}

function isOutfit(value: string | null | undefined): value is Outfit {
  return !!value && (art.OUTFITS as readonly string[]).includes(value)
}

/** One full-size SVG layer. Layers stack in render order and animate as whole views. */
function Layer({ shapes, style, transform }: { shapes: Shape[]; style?: AnimatedViewStyle; transform?: string }) {
  if (!shapes.length) return null
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" viewBox={art.VIEW_BOX}>
        <G transform={transform}>
          {shapes.map((s, i) => (
            <Path
              key={i}
              d={s.d}
              fill={s.fill ?? 'none'}
              opacity={s.opacity}
              stroke={s.width ? (s.stroke ?? art.INK) : undefined}
              strokeWidth={s.width}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </G>
      </Svg>
    </Animated.View>
  )
}

function Ear({ side, mood, colors, reduceMotion }: { side: 'left' | 'right'; mood: Mood; colors: art.BunnyColors; reduceMotion: boolean }) {
  const base = art.EAR_BASE[side]
  const sign = side === 'left' ? -1 : 1
  const target = art.earPose[mood][side]
  const angle = useSharedValue(target)
  const twitch = useSharedValue(0)

  useEffect(() => {
    angle.set(reduceMotion ? target : withSpring(target, spring))
  }, [angle, target, reduceMotion])

  // A quick flick every 4 to 9 seconds, the two ears out of step.
  useRandomly(!reduceMotion, side === 'left' ? 4000 : 6000, 9000, () => {
    twitch.set(withSequence(withTiming(1, { duration: 90 }), withTiming(-0.4, { duration: 110 }), withSpring(0, spring)))
  })

  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${sign * (angle.get() + 7 * twitch.get())}deg` }] }))
  return <Layer shapes={art.ear(colors)} transform={`translate(${base.x} ${base.y})`} style={[style, { transformOrigin: origin(base.x, base.y) }]} />
}

function Eyes({ mood, reduceMotion }: { mood: Mood; reduceMotion: boolean }) {
  const blink = useSharedValue(0)
  const canBlink = !reduceMotion && (mood === 'happy' || mood === 'thirsty')
  useRandomly(canBlink, 3000, 6000, () => {
    blink.set(withSequence(withTiming(1, { duration: 70 }), withTiming(0, { duration: 120 })))
  })
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 - 0.9 * blink.get() }] }))
  return <Layer shapes={art.eyes(mood)} style={[style, { transformOrigin: origin(100, art.EYE_Y) }]} />
}

/** z's float up, the sweat drop bobs, sparkles twinkle. Static with Reduce Motion. */
function Extra({ shapes, index, mood, reduceMotion }: { shapes: Shape[]; index: number; mood: Mood; reduceMotion: boolean }) {
  const t = useLoop(!reduceMotion, mood === 'celebrating' ? 700 : 1400, index * 380)
  const style = useAnimatedStyle(() => {
    const v = t.get()
    if (mood === 'sleepy') return { opacity: 0.45 + 0.55 * v, transform: [{ translateY: -4 * v }] }
    if (mood === 'thirsty') return { transform: [{ translateY: 3 * v }] }
    return { opacity: 0.5 + 0.5 * v, transform: [{ scale: 0.75 + 0.3 * v }] }
  })
  const center = extraCenter(mood, index)
  return <Layer shapes={shapes} style={[style, { transformOrigin: origin(center.x, center.y) }]} />
}

const SPARKLE_CENTERS = [
  { x: 28, y: 46 },
  { x: 176, y: 40 },
  { x: 14, y: 150 },
  { x: 186, y: 152 },
]
function extraCenter(mood: Mood, index: number) {
  return mood === 'celebrating' ? SPARKLE_CENTERS[index] : { x: 150, y: 60 }
}

/** A 0 -> 1 -> 0 ping-pong loop on the UI thread, or a still 0 when disabled. */
function useLoop(enabled: boolean, halfPeriod: number, delay = 0): SharedValue<number> {
  const value = useSharedValue(0)
  useEffect(() => {
    if (!enabled) {
      cancelAnimation(value)
      value.set(0)
      return
    }
    value.set(withDelay(delay, withRepeat(withTiming(1, { duration: halfPeriod, easing: EASE }), -1, true)))
    return () => cancelAnimation(value)
  }, [enabled, halfPeriod, delay, value])
  return value
}

/** Calls `action` again and again after a random pause between min and max ms. */
function useRandomly(enabled: boolean, min: number, max: number, action: () => void) {
  const actionRef = useRef(action)
  useEffect(() => {
    actionRef.current = action
  })
  useEffect(() => {
    if (!enabled) return
    let timer: ReturnType<typeof setTimeout>
    const schedule = () => {
      timer = setTimeout(() => {
        actionRef.current()
        schedule()
      }, min + Math.random() * (max - min))
    }
    schedule()
    return () => clearTimeout(timer)
  }, [enabled, min, max])
}

/** Hop: a little crouch, a jump of 16 % of the size, a squashy landing. About 550 ms. */
function useHop(hopKey: number, reduceMotion: boolean) {
  const lift = useSharedValue(0)
  const squash = useSharedValue(1)
  const first = useRef(hopKey)
  useEffect(() => {
    if (hopKey === first.current || reduceMotion) return
    const up = Easing.out(Easing.quad)
    const down = Easing.in(Easing.quad)
    lift.set(withSequence(withTiming(0, { duration: 90 }), withTiming(1, { duration: 200, easing: up }), withTiming(0, { duration: 190, easing: down })))
    squash.set(
      withSequence(
        withTiming(0.9, { duration: 90 }),
        withTiming(1.06, { duration: 200 }),
        withTiming(1, { duration: 190 }),
        withTiming(0.92, { duration: 70 }),
        withSpring(1, spring),
      ),
    )
  }, [hopKey, reduceMotion, lift, squash])
  return { lift, squash }
}
