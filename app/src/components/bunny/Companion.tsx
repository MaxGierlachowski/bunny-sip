import { useEffect } from 'react'
import { Image } from 'expo-image'
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import { companionArt } from './art'
import { useLoop, useRandomly } from './Bunny'

export type CompanionSpot = { x: number; y: number }

type Props = {
  id: string | null | undefined
  /** Scene width in dp; the companion scales with it. */
  width: number
  /** Where it lives, in scene dp: the glass rim (bird), around the head (butterfly), beside the glass (bee), at the feet (chick). */
  spots: { rim: CompanionSpot; head: CompanionSpot; glass: CompanionSpot; feet: CompanionSpot }
  paused?: boolean
}

const SIZE: Record<string, number> = { bird: 0.15, butterfly: 0.12, bee: 0.1, chick: 0.13 }

/** A little friend next to the bunny. Flyers loop on a figure eight, sitters bob and hop now and then. Still with Reduce Motion. */
export function Companion({ id, width, spots, paused }: Props) {
  const reduceMotion = useReducedMotion()
  if (!id || !companionArt[id]) return null
  const size = width * SIZE[id]
  const still = paused || reduceMotion
  if (id === 'butterfly' || id === 'bee') {
    const spot = id === 'bee' ? spots.glass : spots.head
    return <Flyer source={companionArt[id]} size={size} spot={spot} radius={width * (id === 'bee' ? 0.09 : 0.13)} flap={id === 'butterfly'} still={still} />
  }
  return <Sitter source={companionArt[id]} size={size} spot={id === 'bird' ? spots.rim : spots.feet} still={still} />
}

/** Loops a figure eight around `spot`; a butterfly flaps its wings, a bee buzzes and turns with its flight. */
function Flyer({ source, size, spot, radius, flap, still }: { source: number; size: number; spot: CompanionSpot; radius: number; flap: boolean; still: boolean }) {
  const t = useClock(!still, flap ? 9000 : 5200)
  const wings = useLoop(!still, flap ? 170 : 60)
  const style = useAnimatedStyle(() => {
    const a = t.get() * Math.PI * 2
    const heading = Math.cos(a) >= 0 ? -1 : 1
    return {
      transform: [
        { translateX: spot.x - size / 2 + radius * Math.sin(a) },
        { translateY: spot.y - size / 2 + radius * 0.45 * Math.sin(2 * a) },
        { scaleX: flap ? 1 - 0.55 * wings.get() : heading },
        { translateY: flap ? 0 : -2 * wings.get() },
      ],
    }
  })
  return <Sprite source={source} size={size} style={style} />
}

/** Sits with its feet on `spot`, breathes, and hops or turns around every few seconds. */
function Sitter({ source, size, spot, still }: { source: number; size: number; spot: CompanionSpot; still: boolean }) {
  const breath = useLoop(!still, 900)
  const hop = useSharedValue(0)
  const facing = useSharedValue(1)
  useRandomly(!still, 2500, 6000, () => {
    if (Math.random() < 0.35) facing.set(-facing.get())
    hop.set(withSequence(withTiming(1, { duration: 140, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 160, easing: Easing.in(Easing.quad) })))
  })
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: spot.x - size / 2 },
      { translateY: spot.y - size - hop.get() * size * 0.3 },
      { scaleX: facing.get() },
      { scaleY: 1 + 0.03 * breath.get() },
    ],
    transformOrigin: '50% 100%',
  }))
  return <Sprite source={source} size={size} style={style} />
}

function Sprite({ source, size, style }: { source: number; size: number; style: ReturnType<typeof useAnimatedStyle> }) {
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size }, style]}>
      <Image source={source} style={{ width: size, height: size }} contentFit="contain" />
    </Animated.View>
  )
}

/** 0 -> 1 over `period` ms, again and again, linear. Freezes where it is when disabled. */
export function useClock(enabled: boolean, period: number) {
  const t = useSharedValue(0)
  useEffect(() => {
    if (!enabled) return
    const from = t.get()
    t.set(withSequence(withTiming(1, { duration: (1 - from) * period, easing: Easing.linear }), withTiming(0, { duration: 0 }), withRepeat(withTiming(1, { duration: period, easing: Easing.linear }), -1, false)))
    return () => cancelAnimation(t)
  }, [enabled, period, t])
  return t
}
