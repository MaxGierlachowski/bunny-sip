import { GlassWater, Trophy, type LucideIcon } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Platform, View } from 'react-native'
import { Icon, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { ItemArt } from './item-art'

/** One Plus benefit: art on a 52 tile, bold title, one plain line. Benefits, not features. */
export function BenefitRow({ title, text, art }: { title: string; text: string; art: ReactNode }) {
  return (
    <View accessible accessibilityLabel={`${title}. ${text}`} className="flex-row items-center gap-3.5">
      <View className="size-[52px] items-center justify-center overflow-hidden rounded-2xl bg-plus-ground">{art}</View>
      <View className="flex-1 gap-px">
        <Text className="font-sans-extrabold text-[16px] leading-[21px]">{title}</Text>
        <Text className="font-sans-semibold text-[14px] leading-[19px] text-muted-foreground">{text}</Text>
      </View>
    </View>
  )
}

/** Painted art cropped to the tile (the bunny canvas is taller than wide). */
export const TileArt = ({ id, fur }: { id: string; fur?: string | null }) => (
  <View className="mt-3">
    <ItemArt id={id} fur={fur} size={52} />
  </View>
)

const TileIcon = ({ icon }: { icon: LucideIcon }) => <Icon as={icon} size={24} color="plus" />

/** The benefits of the paywall's first step. iPhone has no home screen widget, so it gets four. */
export const benefits = (name: string, fur?: string | null) => [
  { title: t('Legendäre Outfits', 'Legendary outfits'), text: t('Jeden Monat ein neues, nur für Plus.', 'A new one every month, only with Plus.'), art: <TileArt id="rainbow-wings" fur={fur} /> },
  { title: t(`${name} reagiert auf dich`, `${name} reacts to you`), text: t('Zwinkern, Küsschen und Winken.', 'Winks, kisses and waves.'), art: <TileArt id="love" fur={fur} /> },
  { title: t('Katze, Lama oder Shiba', 'Cat, llama or Shiba'), text: t('Such dir deinen Trinkbuddy aus.', 'Pick your drink buddy.'), art: <TileArt id="llama" /> },
  ...(Platform.OS === 'ios' ? [] : [{ title: t('Trinken direkt im Widget', 'Log right from the widget'), text: t('Ein Tipp auf dem Homescreen genügt.', 'One tap on the home screen is enough.'), art: <TileIcon icon={GlassWater} /> }]),
  { title: t('Bonuspfad und Challenges', 'Bonus path and challenges'), text: t('Mehr Münzen, Boxen und Belohnungen.', 'More coins, boxes and rewards.'), art: <TileIcon icon={Trophy} /> },
]
