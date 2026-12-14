import { Image } from 'expo-image'
import { StyleSheet, View } from 'react-native'
import { shopItem } from '@shared/index.ts'
import { ART_CANVAS, buddyArt, emoteArt, outfitArt } from '@/components/bunny/art'
import { furOf, isOutfit } from '@/components/bunny/shapes'
import { BunnyThumb } from '@/features/burrow/bunny-thumb'
import { PerkPreview } from '@/features/burrow/perk-preview'

const EMOTES = ['wink', 'love', 'wave'] as const
type Emote = (typeof EMOTES)[number]

/**
 * A still picture of anything Plus or a box can bring: an outfit on the bunny, a buddy, an emote (with an optional
 * outfit on top) or a shop perk. Decorative; the name is said next to it.
 */
export function ItemArt({ id, size, fur, outfit }: { id: string; size: number; fur?: string | null; outfit?: string | null }) {
  const box = { width: size, height: (size * ART_CANVAS.height) / ART_CANVAS.width }
  const layer = (source: number) => <Image source={source} style={StyleSheet.absoluteFill} contentFit="fill" />
  if (id in buddyArt || (EMOTES as readonly string[]).includes(id)) {
    const source = id in buddyArt ? buddyArt[id as keyof typeof buddyArt] : emoteArt[furOf(fur)][id as Emote]
    return (
      <View style={box} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {layer(source)}
        {!(id in buddyArt) && isOutfit(outfit) && layer(outfitArt[outfit])}
      </View>
    )
  }
  const item = shopItem(id)
  if (item && item.kind !== 'outfit') return <PerkPreview kind={item.kind} id={id} fur={fur} size={size} />
  return <BunnyThumb outfit={id} fur={fur} size={size} />
}
