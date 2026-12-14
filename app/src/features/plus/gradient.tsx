import { useId } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { useThemeColors } from '@/theme/colors'

/** Mixes two #RRGGBB colours, `share` of the first (CSS color-mix in srgb). */
export function mix(a: string, b: string, share: number) {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  const out = [0, 1, 2].map((i) => Math.round(channel(a, i) * share + channel(b, i) * (1 - share)))
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

/** The Plus gradient: berry to a touch of epic purple, left to right. */
export function usePlusGradient(): [string, string] {
  const colors = useThemeColors()
  return [colors.plus, mix(colors.plus, colors.epic, 0.6)]
}

/**
 * A gradient behind the content of its parent (absolute fill, no touches). `linear` runs along `angle` degrees
 * (0 = left to right), `radial` fades from the top centre like the paywall background, `glow` fades from the
 * centre of colors[0] to transparent (colors[1] is ignored).
 */
export function Gradient({ colors, kind = 'linear', angle = 0 }: { colors: [string, string]; kind?: 'linear' | 'radial' | 'glow'; angle?: number }) {
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const rad = (angle * Math.PI) / 180
  const [dx, dy] = [Math.cos(rad) / 2, Math.sin(rad) / 2]
  return (
    <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          {kind === 'linear' ? (
            <LinearGradient id={id} x1={0.5 - dx} y1={0.5 - dy} x2={0.5 + dx} y2={0.5 + dy}>
              <Stop offset={0} stopColor={colors[0]} />
              <Stop offset={1} stopColor={colors[1]} />
            </LinearGradient>
          ) : kind === 'glow' ? (
            <RadialGradient id={id} cx="50%" cy="50%" r="50%">
              <Stop offset={0.35} stopColor={colors[0]} />
              <Stop offset={1} stopColor={colors[0]} stopOpacity={0} />
            </RadialGradient>
          ) : (
            <RadialGradient id={id} cx="50%" cy="0%" rx="120%" ry="50%" fx="50%" fy="0%">
              <Stop offset={0} stopColor={colors[0]} />
              <Stop offset={0.7} stopColor={colors[1]} />
            </RadialGradient>
          )}
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  )
}
