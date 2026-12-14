import type { ReactNode } from 'react'
import { View } from 'react-native'
import Svg, { Ellipse, G, Path } from 'react-native-svg'
import { useThemeColors } from '@/theme/colors'

const DRIFT =
  'M0 16 L0 9 Q9 0 18 4 Q32 0 46 7 Q58 -1 70 3 Q87 -1 104 6 Q116 -2 128 2 Q144 -2 160 5 Q178 -1 196 3 Q209 -1 222 7 Q238 -2 254 2 Q267 -2 280 6 Q296 0 312 4 Q324 0 336 8 Q344 4 353 10 L353 16 Z'
const DRIPS = [
  [64, 5, 9],
  [150, 4, 7],
  [268, 5, 10],
] as const

function Snow({ fill }: { fill: string }) {
  return (
    <G fill={fill}>
      <Path d={DRIFT} />
      {DRIPS.map(([cx, rx, ry]) => (
        <Ellipse key={cx} cx={cx} cy={16} rx={rx} ry={ry} />
      ))}
    </G>
  )
}

/**
 * A soft snow drift on the top edge of a card or grid (Christmas look). `span` is the share of the width it covers
 * from the left, for a grid row that is not full. Without `on` it renders the children only.
 */
export function SnowCap({ on = true, span = 1, children }: { on?: boolean; span?: number; children: ReactNode }) {
  const { snow, ink } = useThemeColors()
  if (!on) return children
  return (
    <View style={{ marginTop: 6 }}>
      {children}
      <View pointerEvents="none" aria-hidden style={{ position: 'absolute', left: 0, width: `${span * 100}%`, top: -10, height: 26, paddingHorizontal: 8 }}>
        <Svg width="100%" height="100%" viewBox="0 0 353 26" preserveAspectRatio="none">
          <G y={1.2} opacity={0.14}>
            <Snow fill={ink} />
          </G>
          <Snow fill={snow} />
        </Svg>
      </View>
    </View>
  )
}
