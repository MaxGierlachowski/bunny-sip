import { StyleSheet, View } from 'react-native'
import { Image } from 'expo-image'
import Animated, { useAnimatedStyle, useReducedMotion, type SharedValue } from 'react-native-reanimated'
import { weatherArt } from './art'
import { useLoop } from './Bunny'
import { useClock } from './Companion'

type Props = { id: string | null | undefined; width: number; height: number; paused?: boolean }

export type Kind = { sprite: number; count: number; size: number; period: number; sway: number; drift: number; spin: number }

export const KINDS: Record<string, Kind> = {
  rain: { sprite: weatherArt.raindrop, count: 16, size: 12, period: 1300, sway: 0, drift: -0.06, spin: 0 },
  snowfall: { sprite: weatherArt.snowflake, count: 14, size: 16, period: 9000, sway: 18, drift: 0, spin: 90 },
  blossoms: { sprite: weatherArt.petal, count: 10, size: 18, period: 8000, sway: 30, drift: 0.12, spin: 300 },
}

/**
 * Weather over the Today hero: rain from a drifting cloud, snow, falling blossoms or a warm sun.
 * One clock drives every particle, so it stays cheap. Freezes while paused, still with Reduce Motion.
 */
export function Weather({ id, width, height, paused }: Props) {
  const reduceMotion = useReducedMotion()
  const still = paused || reduceMotion
  if (id === 'sunny') return <Sun width={width} still={still} />
  const kind = id ? KINDS[id] : undefined
  if (!kind) return null
  return (
    <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
      {id === 'rain' && <Cloud width={width} still={still} />}
      <Particles kind={kind} width={width} height={height} still={still} />
    </View>
  )
}

/** Falling sprites driven by one clock (also the Christmas snowfall). */
export function Particles({ kind, width, height, still }: { kind: Kind; width: number; height: number; still: boolean }) {
  const clock = useClock(!still, kind.period)
  return Array.from({ length: kind.count }, (_, i) => <Particle key={i} index={i} kind={kind} clock={clock} width={width} height={height} />)
}

function Particle({ index, kind, clock, width, height }: { index: number; kind: Kind; clock: SharedValue<number>; width: number; height: number }) {
  // Golden ratio steps spread phases, the plastic ratio spreads columns; unrelated steps keep flakes off one diagonal.
  const phase = (index * 0.618) % 1
  const x = ((index * 0.7549 + 0.05) % 1) * width
  const size = kind.size * (0.75 + 0.5 * ((index * 0.73) % 1))
  const top = kind.sprite === weatherArt.raindrop ? height * 0.12 : -size
  const style = useAnimatedStyle(() => {
    const p = (clock.get() + phase) % 1
    return {
      opacity: Math.min(1, p * 8, (1 - p) * 6),
      transform: [
        { translateX: x + kind.drift * width * p + kind.sway * Math.sin((p * 2 + phase) * Math.PI * 2) },
        { translateY: top + p * (height - top) },
        { rotate: `${kind.spin ? kind.spin * p + index * 37 : 0}deg` },
      ],
    }
  })
  return (
    <Animated.View style={[{ position: 'absolute', width: size, height: size }, style]}>
      <Image source={kind.sprite} style={{ width: size, height: size }} contentFit="contain" />
    </Animated.View>
  )
}

function Cloud({ width, still }: { width: number; still: boolean }) {
  const drift = useLoop(!still, 6000)
  const w = width * 0.42
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: width * 0.04 + drift.get() * width * 0.12 }] }))
  return (
    <Animated.View style={[{ position: 'absolute', top: 4, width: w, height: w * 0.6, opacity: 0.92 }, style]}>
      <Image source={weatherArt.cloud} style={StyleSheet.absoluteFill} contentFit="contain" />
    </Animated.View>
  )
}

function Sun({ width, still }: { width: number; still: boolean }) {
  const glow = useLoop(!still, 2400)
  const turn = useClock(!still, 40000)
  const size = width * 0.3
  const style = useAnimatedStyle(() => ({ opacity: 0.85 + 0.15 * glow.get(), transform: [{ rotate: `${turn.get() * 360}deg` }, { scale: 1 + 0.04 * glow.get() }] }))
  return (
    <Animated.View pointerEvents="none" aria-hidden style={[{ position: 'absolute', top: -size * 0.25, right: -size * 0.15, width: size, height: size }, style]}>
      <Image source={weatherArt.sun} style={StyleSheet.absoluteFill} contentFit="contain" />
    </Animated.View>
  )
}
