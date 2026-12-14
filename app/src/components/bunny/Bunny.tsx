import { useEffect, useRef } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { Image } from 'expo-image'
import Animated, {
  cancelAnimation,
  Easing,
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
import Svg, { Path } from 'react-native-svg'
import { spring } from '@/theme/motion'
import { ART_CANVAS, buddyArt, bunnyArt, emoteArt, outfitArt } from './art'
import { EPIC_OUTFITS, EPIC_SPARKLES, furOf, INK, isBuddy, isEmote, isOutfit, moodExtras, type Extra, type Mood, type Shape } from './shapes'

export type { Buddy, Emote, Fur, Mood, Outfit } from './shapes'
export { BUDDIES, EMOTES, EPIC_OUTFITS, FURS, MOODS, OUTFITS } from './shapes'

export type BunnyProps = {
  mood: Mood
  /** One of OUTFITS (e.g. 'scarf', 'party-hat', 'wizard') or null; unknown ids draw no outfit. */
  outfit?: string | null
  /** One of FURS ('snow', 'caramel', 'cloud', 'cocoa'); snow for null or unknown ids. */
  fur?: string | null
  /** A drink buddy (BUDDIES) drawn instead of the bunny, without outfit and fur; null for the bunny. */
  buddy?: string | null
  /** An emote pose (EMOTES) shown instead of the mood while set; ignored for buddies. */
  emote?: string | null
  /** Width in dp; the height is BUNNY_ASPECT x width. Default 160. */
  size?: number
  /** Change this number to make the bunny hop once (e.g. increment it after each log). */
  hopKey?: number
  /** Draw the soft ground shadow. Default true (BunnyScene draws its own). */
  shadow?: boolean
  /** Hide from screen readers when the mood is already said in text nearby. */
  decorative?: boolean
  /** Overrides the spoken mood description. */
  accessibilityLabel?: string
  /** Stop the idle loops (breathing, blinks, sway) while the bunny is off screen. Hops still play. */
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

/** Height / width of the bunny view (the painted art canvas). */
export const BUNNY_ASPECT = ART_CANVAS.height / ART_CANVAS.width
/** Where the feet touch the ground, as a share of the height. */
export const BUNNY_FEET = 0.975

const VIEW_BOX = `0 0 ${ART_CANVAS.width} ${ART_CANVAS.height}`
const EASE = Easing.bezier(0.45, 0, 0.55, 1)
const FEET = `50% ${BUNNY_FEET * 100}%`
const origin = (x: number, y: number) => `${(x / ART_CANVAS.width) * 100}% ${(y / ART_CANVAS.height) * 100}%`

/**
 * The Bunny Sip mascot: painted layers (art.ts) animated on the UI thread with Reanimated.
 * Idle: breathing, a slow sway, random blinks (3 to 6 s), mood extras (z's, sweat drop, sparkles), epic outfit glints.
 * Mood changes crossfade. Reduce Motion: a still bunny, no loops, no hop.
 */
export function Bunny({ mood, outfit, fur, buddy, emote, size = 160, hopKey = 0, shadow = true, decorative, paused = false, accessibilityLabel, style }: BunnyProps) {
  const art = bunnyArt[furOf(fur)]
  const animal = isBuddy(buddy) ? buddy : null
  const pose = !animal && isEmote(emote) ? emoteArt[furOf(fur)][emote] : null
  const worn = !animal && isOutfit(outfit) ? outfit : null
  // An emote pose brings its own face: no z's or sweat drop on top of it.
  const extrasMood: Mood = pose ? 'happy' : mood
  const epic = !!worn && (EPIC_OUTFITS as readonly string[]).includes(worn)
  const reduceMotion = useReducedMotion()
  const hop = useHop(hopKey, reduceMotion)
  // Idle loops stop with Reduce Motion and while paused.
  const still = reduceMotion || paused
  const breath = useLoop(!still, 1700)
  const sway = useLoop(!still, 2600, 400)
  const twinkle = useLoop(!still && epic, 1100)

  const hopStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -hop.lift.get() * size * 0.14 }, { scaleY: hop.squash.get() }, { scaleX: 2 - hop.squash.get() }],
  }))
  const breathStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${1.6 * (sway.get() - 0.5)}deg` }, { scaleY: 1 + 0.016 * breath.get() }, { scaleX: 1 - 0.006 * breath.get() }],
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
      {shadow && (
        <Animated.View style={[StyleSheet.absoluteFill, shadowStyle, { transformOrigin: FEET }]}>
          <Shapes shapes={[{ d: 'M330 1562a310 34 0 1 0 620 0a310 34 0 1 0 -620 0Z', fill: INK, opacity: 0.1 }]} />
        </Animated.View>
      )}
      <Animated.View style={[StyleSheet.absoluteFill, hopStyle, { transformOrigin: FEET }]}>
        <Animated.View style={[StyleSheet.absoluteFill, breathStyle, { transformOrigin: FEET }]}>
          <Picture source={animal ? buddyArt[animal] : (pose ?? art[mood])} transition={220} />
          {!animal && !pose && (mood === 'happy' || mood === 'thirsty') && <Blink source={art.blink} enabled={!still} />}
          {worn && <Picture source={outfitArt[worn]} />}
          {moodExtras(extrasMood).map((extra, i) => (
            <FloatingExtra key={`${extrasMood}${i}`} extra={extra} index={i} mood={extrasMood} still={still} />
          ))}
          {epic && (
            <Animated.View style={[StyleSheet.absoluteFill, twinkleStyle]}>
              <Shapes shapes={EPIC_SPARKLES} />
            </Animated.View>
          )}
        </Animated.View>
      </Animated.View>
    </View>
  )
}

/** One full-canvas painted layer. Layers line up because every image shares the art canvas. */
function Picture({ source, transition }: { source: number; transition?: number }) {
  return <Image source={source} style={StyleSheet.absoluteFill} contentFit="fill" transition={transition} />
}

function Shapes({ shapes }: { shapes: Shape[] }) {
  return (
    <Svg width="100%" height="100%" viewBox={VIEW_BOX} style={StyleSheet.absoluteFill}>
      {shapes.map((s, i) => (
        <Path key={i} d={s.d} fill={s.fill ?? 'none'} opacity={s.opacity} stroke={s.stroke} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  )
}

/** Closed eyes shown for a moment every 3 to 6 seconds. */
function Blink({ source, enabled }: { source: number; enabled: boolean }) {
  const shut = useSharedValue(0)
  useRandomly(enabled, 3000, 6000, () => {
    shut.set(withSequence(withTiming(1, { duration: 40 }), withDelay(110, withTiming(0, { duration: 40 }))))
  })
  const style = useAnimatedStyle(() => ({ opacity: shut.get() }))
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Picture source={source} />
    </Animated.View>
  )
}

/** z's float up, the sweat drop bobs, sparkles twinkle. Static with Reduce Motion. */
function FloatingExtra({ extra, index, mood, still }: { extra: Extra; index: number; mood: Mood; still: boolean }) {
  const t = useLoop(!still, mood === 'celebrating' ? 700 : 1400, index * 380)
  const style = useAnimatedStyle(() => {
    const v = t.get()
    if (mood === 'sleepy') return { opacity: 0.45 + 0.55 * v, transform: [{ translateY: -4 * v }] }
    if (mood === 'thirsty') return { transform: [{ translateY: 3 * v }] }
    return { opacity: 0.5 + 0.5 * v, transform: [{ scale: 0.75 + 0.3 * v }] }
  })
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style, { transformOrigin: origin(extra.x, extra.y) }]}>
      <Shapes shapes={extra.shapes} />
    </Animated.View>
  )
}

/** A 0 -> 1 -> 0 ping-pong loop on the UI thread, or a still 0 when disabled. */
export function useLoop(enabled: boolean, halfPeriod: number, delay = 0): SharedValue<number> {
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
export function useRandomly(enabled: boolean, min: number, max: number, action: () => void) {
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

/** Hop: a little crouch, a jump of 14 % of the size, a squashy landing. About 550 ms. */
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
        withTiming(0.92, { duration: 90 }),
        withTiming(1.05, { duration: 200 }),
        withTiming(1, { duration: 190 }),
        withTiming(0.94, { duration: 70 }),
        withSpring(1, spring),
      ),
    )
  }, [hopKey, reduceMotion, lift, squash])
  return { lift, squash }
}
