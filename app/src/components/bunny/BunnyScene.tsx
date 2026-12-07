import { useState } from 'react'
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Ellipse } from 'react-native-svg'
import { Bunny, BUNNY_ASPECT, moodLabel, type Mood } from './Bunny'
import { Glass } from './Glass'
import { GLASS_ASPECT } from './glassShape'

export type BunnySceneProps = {
  /** Today's progress 0..1 (the glass level). */
  progress: number
  mood: Mood
  outfit?: string | null
  /** Fur colour id (see FURS), snow by default. */
  fur?: string | null
  /** Stop idle loops and moving water while the scene is off screen. */
  paused?: boolean
  /** Increment to make the bunny hop. */
  hopKey?: number
  /** Increment to drop a drop into the glass. */
  dropKey?: number
  /** Colour of the last drink, default water. */
  liquidColor?: string | null
  /** Fixed width; by default the scene fills its parent's width (max 420). */
  width?: number
  /** Spoken summary, e.g. "Bunny is happy. 1.2 of 2 litres." Default: mood and fill level. */
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
}

const MAX_WIDTH = 420

/**
 * Today hero: the bunny leans on a big glass that fills with today's progress, both on one soft shadow.
 * Scales with the available width. One accessible element; the art inside is hidden from screen readers.
 */
export function BunnyScene({ progress, mood, outfit, fur, paused, hopKey, dropKey, liquidColor, width, accessibilityLabel, style }: BunnySceneProps) {
  const [measured, setMeasured] = useState(0)
  const w = Math.min(width ?? measured, MAX_WIDTH)
  const onLayout = (e: LayoutChangeEvent) => setMeasured(Math.round(e.nativeEvent.layout.width))

  const glassW = w * 0.44
  const glassH = glassW * GLASS_ASPECT
  const bunnyW = w * 0.54
  const bunnyH = bunnyW * BUNNY_ASPECT
  const headroom = glassW * 0.24
  const height = Math.max(glassH, bunnyH * 0.97) + headroom + 8
  const ground = height - 8
  const glassX = w * 0.07
  const bunnyX = glassX + glassW - bunnyW * 0.3
  const label = accessibilityLabel ?? `${moodLabel[mood]}. Glass ${Math.round(Math.max(progress, 0) * 100)} % full.`

  return (
    <View
      onLayout={width ? undefined : onLayout}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[{ width: width ?? '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', height: w ? height : 1 }, style]}
    >
      {w > 0 && (
        <View aria-hidden style={{ flex: 1 }}>
          <Svg width={w} height={height} style={{ position: 'absolute' }}>
            <Ellipse cx={glassX + glassW * 0.5} cy={ground - 2} rx={glassW * 0.5} ry={w * 0.022} fill="#3B2F3A" opacity={0.09} />
            <Ellipse cx={bunnyX + bunnyW * 0.5} cy={ground - 2} rx={bunnyW * 0.34} ry={w * 0.022} fill="#3B2F3A" opacity={0.1} />
          </Svg>
          <Glass
            progress={progress}
            width={glassW}
            liquidColor={liquidColor}
            dropKey={dropKey}
            paused={paused}
            style={{ position: 'absolute', left: glassX, top: ground - glassH - 2 }}
          />
          <Bunny
            mood={mood}
            outfit={outfit}
            fur={fur}
            paused={paused}
            size={bunnyW}
            hopKey={hopKey}
            shadow={false}
            decorative
            style={{ position: 'absolute', left: bunnyX, top: ground - bunnyH * 0.985 }}
          />
        </View>
      )}
    </View>
  )
}
