import { StyleSheet, View } from 'react-native'
import { Image } from 'expo-image'
import { ART_CANVAS, BACK_OUTFITS, bunnyArt, outfitArt } from '@/components/bunny/art'
import { furOf, isOutfit } from '@/components/bunny/shapes'

/** A still, cheap bunny for grids and the path: the painted art without any animation. */
export function BunnyThumb({ outfit, fur, size = 72 }: { outfit: string | null; fur?: string | null; size?: number }) {
  const worn = isOutfit(outfit) ? outfit : null
  const layer = (source: number) => <Image source={source} style={StyleSheet.absoluteFill} contentFit="fill" />
  return (
    <View
      style={{ width: size, height: (size * ART_CANVAS.height) / ART_CANVAS.width }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      {worn && BACK_OUTFITS.includes(worn) && layer(outfitArt[worn])}
      {layer(bunnyArt[furOf(fur)].happy)}
      {worn && !BACK_OUTFITS.includes(worn) && layer(outfitArt[worn])}
    </View>
  )
}
