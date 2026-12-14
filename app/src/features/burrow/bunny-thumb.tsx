import { StyleSheet, View } from 'react-native'
import { Image } from 'expo-image'
import { ART_CANVAS, buddyArt, bunnyArt, emoteArt, outfitArt } from '@/components/bunny/art'
import { furOf, isBuddy, isEmote, isOutfit } from '@/components/bunny/shapes'

type Props = {
  outfit: string | null
  fur?: string | null
  /** A drink buddy instead of the bunny (no outfit, no fur). */
  buddy?: string | null
  /** An emote pose instead of the happy bunny. */
  emote?: string | null
  size?: number
}

/** A still, cheap bunny for grids and the path: the painted art without any animation. */
export function BunnyThumb({ outfit, fur, buddy, emote, size = 72 }: Props) {
  const animal = isBuddy(buddy) ? buddy : null
  const worn = !animal && isOutfit(outfit) ? outfit : null
  const body = animal ? buddyArt[animal] : isEmote(emote) ? emoteArt[furOf(fur)][emote] : bunnyArt[furOf(fur)].happy
  const layer = (source: number) => <Image source={source} style={StyleSheet.absoluteFill} contentFit="fill" />
  return (
    <View
      style={{ width: size, height: (size * ART_CANVAS.height) / ART_CANVAS.width }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      {layer(body)}
      {worn && layer(outfitArt[worn])}
    </View>
  )
}
