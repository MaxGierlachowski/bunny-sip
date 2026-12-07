import { useId } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { useThemeColors } from '@/theme/colors'

type Props = {
  /** Which edge the fade sits on; the colour is solid there and clears towards the content. */
  edge?: 'top' | 'bottom'
  /** Solid part at the edge, e.g. the status bar height. */
  solid?: number
  /** Length of the soft part. */
  fade?: number
  /** Colour to fade from, default the screen background. */
  color?: string
  style?: StyleProp<ViewStyle>
}

// Eased stops, so the fade has no visible start or end line.
const STOPS = [
  [0, 1],
  [0.3, 0.82],
  [0.6, 0.42],
  [0.85, 0.12],
  [1, 0],
] as const

/** Content scrolls softly under this instead of being cut at the status bar or a header. Ignores touches. */
export function EdgeFade({ edge = 'top', solid = 0, fade = 28, color, style }: Props) {
  const background = useThemeColors().background
  const fill = color ?? background
  const id = `fade${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const top = edge === 'top'
  return (
    <View pointerEvents="none" aria-hidden style={[{ position: 'absolute', left: 0, right: 0, [edge]: 0, height: solid + fade }, style]}>
      {top && solid > 0 && <View style={{ height: solid, backgroundColor: fill }} />}
      <Svg width="100%" height={fade}>
        <Defs>
          <LinearGradient id={id} x1="0" y1={top ? 0 : 1} x2="0" y2={top ? 1 : 0}>
            {STOPS.map(([offset, opacity]) => (
              <Stop key={offset} offset={offset} stopColor={fill} stopOpacity={opacity} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      {!top && solid > 0 && <View style={{ height: solid, backgroundColor: fill }} />}
    </View>
  )
}
