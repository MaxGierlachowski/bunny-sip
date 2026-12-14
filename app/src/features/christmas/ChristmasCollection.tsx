import { View } from 'react-native'
import { CHRISTMAS_OUTFITS } from '@shared/index.ts'
import { Text } from '@/components/ui'
import { OutfitGrid } from '@/features/burrow/outfit-grid'
import type { ItemStatus } from '@/features/burrow/outfits'
import { t } from '@/lib/lang'
import { SnowCap } from './SnowCap'

type Props = {
  selected: string | null
  fur?: string | null
  statusOf: (id: string) => ItemStatus
  onSelect: (id: string | null) => void
  onBuy: (id: string) => void
}

/** Hasenbau section with the seasonal outfits, shown from 1 December to 6 January. */
export function ChristmasCollection({ selected, fur, statusOf, onSelect, onBuy }: Props) {
  return (
    <View className="gap-3">
      <Text variant="headline" accessibilityRole="header" className="text-[20px] leading-[26px]">
        {t('Weihnachtskollektion', 'Christmas collection')}
      </Text>
      <Text variant="caption" className="-mt-1 text-[15px] leading-[20px]">
        {t('Nur bis zum 6. Januar. Danach bleibt alles, was du hast, im Schrank.', 'Only until 6 January. Everything you have stays in your wardrobe.')}
      </Text>
      <SnowCap span={Math.min(1, CHRISTMAS_OUTFITS.length / 3)}>
        <OutfitGrid items={[...CHRISTMAS_OUTFITS]} kind="outfit" selected={selected} fur={fur} statusOf={statusOf} onSelect={onSelect} onBuy={onBuy} />
      </SnowCap>
    </View>
  )
}

/** Wardrobe outfits without the Christmas ones; out of season the ones you own come back to the wardrobe. */
export const wardrobeOutfits = (ids: string[], season: boolean, statusOf: (id: string) => ItemStatus) =>
  ids.filter((id) => !(CHRISTMAS_OUTFITS as readonly string[]).includes(id) || (!season && statusOf(id).kind === 'owned'))
