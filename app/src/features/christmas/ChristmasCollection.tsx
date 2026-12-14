import { useContext } from 'react'
import { View } from 'react-native'
import { SHOP, type Settings } from '@shared/index.ts'
import { Text } from '@/components/ui'
import { OutfitGrid } from '@/features/burrow/outfit-grid'
import type { ItemStatus } from '@/features/burrow/outfits'
import { t } from '@/lib/lang'
import { ChristmasContext } from '@/theme/colors'
import { SnowCap } from './SnowCap'

/** The seasonal shop items: Santa hat, antlers and the Heiligabend scene. */
const COLLECTION = SHOP.filter((i) => i.season === 'christmas')
const kindOf = (id: string | null) => COLLECTION.find((i) => i.id === id)?.kind ?? 'outfit'

type Props = {
  outfit: string | null
  scene?: string | null
  fur?: string | null
  statusOf: (id: string) => ItemStatus
  onWear: (patch: Partial<Settings>) => void
  onBuy: (id: string) => void
}

/** Hasenbau section with the seasonal items, shown from 1 December to 6 January. */
export function ChristmasCollection({ outfit, scene, fur, statusOf, onWear, onBuy }: Props) {
  // Snow only in the Christmas look; the collection itself is there all season.
  const look = useContext(ChristmasContext)
  return (
    <View className="gap-3">
      <Text variant="headline" accessibilityRole="header" className="text-[20px] leading-[26px]">
        {t('Weihnachtskollektion', 'Christmas collection')}
      </Text>
      <Text variant="caption" className="-mt-1 text-[15px] leading-[20px]">
        {t('Nur bis zum 6. Januar. Danach bleibt alles, was du hast, im Schrank.', 'Only until 6 January. Everything you have stays in your wardrobe.')}
      </Text>
      <SnowCap on={look} span={Math.min(1, COLLECTION.length / 3)}>
        <OutfitGrid
          items={COLLECTION.map((i) => i.id)}
          kind="outfit"
          kindOf={kindOf}
          selected={[outfit, scene ?? null]}
          fur={fur}
          statusOf={statusOf}
          onSelect={(id) => onWear({ [kindOf(id)]: id })}
          onBuy={onBuy}
        />
      </SnowCap>
    </View>
  )
}

/** Regular wardrobe and scene lists show a Christmas item only once you own it. */
export const ownedChristmasOnly = <T extends string | null>(ids: T[], statusOf: (id: string) => ItemStatus) =>
  ids.filter((id) => !id || !COLLECTION.some((i) => i.id === id) || statusOf(id).kind === 'owned')
