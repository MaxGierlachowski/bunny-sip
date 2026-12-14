import { View } from 'react-native'
import { ODDS, type Rarity } from '@shared/index.ts'
import { Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'
import { PlusBadge } from './plus-badge'
import { RarityPill, rarityLabel } from './rarity'

const BAR: Record<Rarity, string> = { normal: 'bg-muted-foreground/45', epic: 'bg-epic', legendary: 'bg-legendary-soft' }

/** Odds per rarity from the same table the server rolls with, shown before every box purchase. */
export function OddsTable({ plus }: { plus: boolean }) {
  const odds = ODDS[plus ? 'plus' : 'free']
  return (
    <View testID="odds" className="gap-2.5 rounded-[20px] bg-muted p-4">
      <Text accessibilityRole="header" className="font-sans-extrabold text-[14px] leading-[18px]">
        {t('So stehen die Chancen', 'The odds')}
      </Text>
      {(['normal', 'epic', 'legendary'] as const).map((rarity) => {
        const share = Math.round(odds[rarity] * 100)
        const locked = !plus && rarity === 'legendary'
        return (
          <View key={rarity} accessible accessibilityLabel={`${rarityLabel(rarity)}: ${locked ? t('nur mit Plus', 'Plus only') : `${share} %`}`} className="flex-row items-center gap-2.5">
            <View className="w-[92px]">
              <RarityPill rarity={rarity} dim={locked} />
            </View>
            <View className="h-2 flex-1 overflow-hidden rounded-full bg-card">
              <View className={cn('h-full rounded-full', BAR[rarity])} style={{ width: `${share}%` }} />
            </View>
            <View className="min-w-11 items-end">
              {locked ? <PlusBadge size="sm" tone="soft" label={t('NUR PLUS', 'PLUS ONLY')} /> : <Text className="font-sans-extrabold text-[14px]">{share} %</Text>}
            </View>
          </View>
        )
      })}
      <Text className="font-sans-semibold text-[12px] leading-[17px] text-muted-foreground">
        {t(
          'Jede Box schaltet ein Teil frei, das du noch nicht hast. Keine Doppelten. Hast du schon alles einer Seltenheit, bekommst du Münzen.',
          'Every box unlocks an item you do not have yet. No duplicates. If you own everything of a rarity, you get coins.',
        )}
      </Text>
    </View>
  )
}
