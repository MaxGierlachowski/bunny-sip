import { Ban } from 'lucide-react-native'
import { View } from 'react-native'
import { Image } from 'expo-image'
import type { PerkKind } from '@shared/index.ts'
import { companionArt, sceneArt, weatherArt } from '@/components/bunny/art'
import { Icon } from '@/components/ui'
import { BunnyThumb } from './bunny-thumb'

const WEATHER_ICON: Record<string, number> = { sunny: weatherArt.sun, blossoms: weatherArt.petal, rain: weatherArt.cloud, snowfall: weatherArt.snowflake }

/** Wardrobe sections: shop perks plus the Plus buddies ('bunny' is none) and emotes ('hop' is none). */
export type GridKind = PerkKind | 'buddy' | 'emote'

/** What a shop or wardrobe item looks like, in a box `size` wide and 1.25 x `size` tall. */
export function PerkPreview({ kind, id, outfit, fur, size }: { kind: GridKind; id: string | null; outfit?: string | null; fur?: string | null; size: number }) {
  const box = { width: size, height: size * 1.25 }
  if (kind === 'outfit') return <BunnyThumb outfit={id} fur={fur} size={size} />
  if (kind === 'buddy') return <BunnyThumb outfit={null} fur={fur} buddy={id} size={size} />
  if (kind === 'emote') return <BunnyThumb outfit={null} fur={fur} emote={id} size={size} />
  if (kind === 'fur') return <BunnyThumb outfit={outfit ?? null} fur={id} size={size} />
  if (!id)
    return (
      <View style={box} className="items-center justify-center">
        <Icon as={Ban} size={size * 0.4} color="mutedForeground" />
      </View>
    )
  if (kind === 'scene') return <Image source={sceneArt[id]} style={[box, { borderRadius: 14 }]} contentFit="cover" contentPosition={{ left: '50%', top: '70%' }} />
  const source = kind === 'companion' ? companionArt[id] : WEATHER_ICON[id]
  return (
    <View style={box} className="items-center justify-center">
      <Image source={source} style={{ width: size * 0.85, height: size * 0.85 }} contentFit="contain" />
    </View>
  )
}
