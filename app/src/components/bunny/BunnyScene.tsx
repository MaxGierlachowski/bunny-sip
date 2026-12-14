import { useState } from 'react'
import { Pressable, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Ellipse } from 'react-native-svg'
import { Bunny, BUNNY_ASPECT, BUNNY_FEET, moodLabel, type Mood } from './Bunny'
import { Companion } from './Companion'
import { Glass } from './Glass'
import { GLASS_ASPECT } from './glassShape'

export type BunnySceneProps = {
  /** Today's progress 0..1 (the glass level). */
  progress: number
  mood: Mood
  outfit?: string | null
  /** Fur colour id (see FURS), snow by default. */
  fur?: string | null
  /** Drink buddy shown instead of the bunny (see BUDDIES). */
  buddy?: string | null
  /** Emote pose of the bunny (see EMOTES) while set. */
  emote?: string | null
  /** Makes the bunny a button (emotes), with this spoken label. */
  onBunnyPress?: () => void
  bunnyPressLabel?: string
  /** Companion id (see COMPANION_IDS) or none. */
  companion?: string | null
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
export function BunnyScene({ progress, mood, outfit, fur, buddy, emote, onBunnyPress, bunnyPressLabel, companion, paused, hopKey, dropKey, liquidColor, width, accessibilityLabel, style }: BunnySceneProps) {
  const [measured, setMeasured] = useState(0)
  const w = Math.min(width ?? measured, MAX_WIDTH)
  const onLayout = (e: LayoutChangeEvent) => setMeasured(Math.round(e.nativeEvent.layout.width))

  const glassW = w * 0.4
  const glassH = glassW * GLASS_ASPECT
  const bunnyW = w * 0.57
  const bunnyH = bunnyW * BUNNY_ASPECT
  const height = Math.max(glassH, bunnyH * BUNNY_FEET) + 8
  const ground = height - 8
  const glassX = w * 0.06
  const glassTop = ground - glassH - 2
  const bunnyX = glassX + glassW - bunnyW * 0.33
  const bunnyTop = ground - bunnyH * BUNNY_FEET
  const spots = {
    rim: { x: glassX + glassW * 0.3, y: glassTop + glassH * 0.03 },
    head: { x: bunnyX + bunnyW * 0.62, y: bunnyTop + bunnyH * 0.2 },
    glass: { x: glassX + glassW * 0.35, y: glassTop - w * 0.02 },
    feet: { x: Math.min(bunnyX + bunnyW * 0.9, w * 0.93), y: ground },
  }
  const label = accessibilityLabel ?? `${moodLabel[mood]}. Glass ${Math.round(Math.max(progress, 0) * 100)} % full.`

  return (
    <View onLayout={width ? undefined : onLayout} style={[{ width: width ?? '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', height: w ? height : 1 }, style]}>
      {/* The art is one image for screen readers; the bunny button sits on top of it. */}
      <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ flex: 1 }}>
        {w > 0 && (
          <View aria-hidden style={{ flex: 1 }}>
            <Svg width={w} height={height} style={{ position: 'absolute' }}>
              <Ellipse cx={glassX + glassW * 0.5} cy={ground - 2} rx={glassW * 0.5} ry={w * 0.022} fill="#3B2F3A" opacity={0.09} />
              <Ellipse cx={bunnyX + bunnyW * 0.5} cy={ground - 2} rx={bunnyW * 0.3} ry={w * 0.022} fill="#3B2F3A" opacity={0.1} />
            </Svg>
            <Glass
              progress={progress}
              width={glassW}
              liquidColor={liquidColor}
              dropKey={dropKey}
              paused={paused}
              style={{ position: 'absolute', left: glassX, top: glassTop }}
            />
            <Bunny
              mood={mood}
              outfit={outfit}
              fur={fur}
              buddy={buddy}
              emote={emote}
              paused={paused}
              size={bunnyW}
              hopKey={hopKey}
              shadow={false}
              decorative
              style={{ position: 'absolute', left: bunnyX, top: bunnyTop }}
            />
            <Companion id={companion} width={w} spots={spots} paused={paused} />
          </View>
        )}
      </View>
      {onBunnyPress && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={bunnyPressLabel}
          onPress={onBunnyPress}
          style={{ position: 'absolute', left: bunnyX + bunnyW * 0.15, top: bunnyTop + bunnyH * 0.1, width: bunnyW * 0.7, height: bunnyH * 0.85 }}
        />
      )}
    </View>
  )
}
