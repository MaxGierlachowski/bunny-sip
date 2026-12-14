import { useState } from 'react'
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { KINDS, Particles, type Kind } from '@/components/bunny/Weather'

/** Hero: the 14 flakes of the snowfall weather. Screen: 22 slower flakes over a whole phone screen. */
const DENSITY: Record<'hero' | 'screen', Kind> = { hero: KINDS.snowfall, screen: { ...KINDS.snowfall, count: 22, period: 26000 } }

type Props = { density?: 'hero' | 'screen'; paused?: boolean; style?: StyleProp<ViewStyle> }

/** Falling snow that fills its parent and ignores touches. Freezes while paused and with Reduce Motion. */
export function Snowfall({ density = 'hero', paused, style }: Props) {
  const reduceMotion = useReducedMotion()
  const [size, setSize] = useState({ width: 0, height: 0 })
  return (
    <View pointerEvents="none" aria-hidden onLayout={(e) => setSize(e.nativeEvent.layout)} style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, style]}>
      {size.width > 0 && <Particles kind={DENSITY[density]} width={size.width} height={size.height} still={!!paused || reduceMotion} />}
    </View>
  )
}

/** Snow over the first screen height of a scrolling screen (inside content with 20 dp side padding). */
export function ScreenSnow({ paused }: { paused?: boolean }) {
  const { height } = useWindowDimensions()
  return <Snowfall density="screen" paused={paused} style={{ left: -20, right: -20, bottom: undefined, height, zIndex: 3 }} />
}
