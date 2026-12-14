import type { ReactNode } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion } from 'react-native-reanimated'
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg'
import { useLoop } from '@/components/bunny/Bunny'
import { useThemeColors, type ThemeColors } from '@/theme/colors'

const HEIGHT = 34
/** Space between two bulbs; the wire sags once between them. */
const STEP = 44
const COIN_LIGHT = '#FFD166'

const bulbColors = (c: ThemeColors) => [c.berry, COIN_LIGHT, c.pine, c.water]

/** The garland across the top of Heute and Hasenbau: a pine wire with carrot shaped bulbs that twinkle in three groups. */
export function FairyLights({ paused }: { paused?: boolean }) {
  const { width } = useWindowDimensions()
  const colors = useThemeColors()
  const reduceMotion = useReducedMotion()
  const still = !!paused || reduceMotion
  const xs = Array.from({ length: Math.ceil(width / STEP) }, (_, i) => 20.5 + i * STEP)
  const wire = `M-1.5 3 ${xs.map((x) => `Q${x} 17 ${x + 22} 3`).join(' ')}`
  const palette = bulbColors(colors)
  return (
    <View pointerEvents="none" aria-hidden style={{ height: HEIGHT }}>
      <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill}>
        <Path d={wire} stroke={colors.pine} strokeWidth={2} strokeLinecap="round" fill="none" />
      </Svg>
      {[0, 1, 2].map((group) => (
        <Twinkle key={group} group={group} still={still}>
          <Svg width={width} height={HEIGHT}>
            {xs.map((x, i) => i % 3 === group && <Bulb key={x} x={x} color={palette[i % palette.length]} leaf={colors.pine} ink={colors.ink} />)}
          </Svg>
        </Twinkle>
      ))}
    </View>
  )
}

function Twinkle({ group, still, children }: { group: number; still: boolean; children: ReactNode }) {
  const glow = useLoop(!still, 2400, group * 800)
  const style = useAnimatedStyle(() => ({ opacity: still ? 1 : 0.7 + 0.3 * glow.get() }))
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>
}

/** A carrot: halo, two leaves, socket, tapered body with ridges and a shine. */
function Bulb({ x, color, leaf, ink }: { x: number; color: string; leaf: string; ink: string }) {
  return (
    <G>
      <Circle cx={x} cy={21} r={10} fill={color} opacity={0.22} />
      <Path d={`M${x - 1} 14 Q${x - 6} 13 ${x - 7} 9 Q${x - 3} 10 ${x - 1} 14Z M${x + 1} 14 Q${x + 6} 13 ${x + 7} 9 Q${x + 3} 10 ${x + 1} 14Z`} fill={leaf} />
      <Rect x={x - 2.5} y={10} width={5} height={4} rx={1} fill={ink} opacity={0.55} />
      <Path d={`M${x - 5} 16 Q${x - 5} 13.5 ${x} 13.5 Q${x + 5} 13.5 ${x + 5} 16 Q${x + 3} 24 ${x} 31 Q${x - 3} 24 ${x - 5} 16Z`} fill={color} />
      <Path d={`M${x - 3.5} 19 h2.5 M${x + 0.5} 23 h2.5 M${x - 2} 27 h2`} stroke="#000" strokeWidth={1.1} strokeLinecap="round" opacity={0.15} />
      <Ellipse cx={x - 2.2} cy={18} rx={1.1} ry={2.4} fill="#FFF" opacity={0.7} />
    </G>
  )
}
