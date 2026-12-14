import { View } from 'react-native'
import type { Rarity } from '@shared/index.ts'
import { Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'
import { useThemeColors } from '@/theme/colors'
import { Gradient } from './gradient'

export const rarityLabel = (rarity: Rarity) => ({ normal: t('NORMAL', 'NORMAL'), epic: t('EPISCH', 'EPIC'), legendary: t('LEGENDÄR', 'LEGENDARY') })[rarity]

/** Rarity label: normal (muted), epic (purple), legendary (amber gold sheen). `label` replaces the rarity word, e.g. with an item name. */
export function RarityPill({ rarity, label, dim, className }: { rarity: Rarity; label?: string; dim?: boolean; className?: string }) {
  const colors = useThemeColors()
  return (
    <View className={cn('h-[22px] items-center justify-center self-start overflow-hidden rounded-full px-[9px]', rarity === 'normal' ? 'bg-muted' : 'bg-epic', dim && 'opacity-55', className)}>
      {rarity === 'legendary' && <Gradient colors={[colors.coinLight, colors.plusSoft]} angle={20} />}
      <Text
        className={cn('font-sans-extrabold text-[11px] tracking-[0.06em]', rarity === 'normal' ? 'text-muted-foreground' : rarity === 'epic' ? 'text-white' : 'text-[#3B2F3A]')}
      >
        {label ?? rarityLabel(rarity)}
      </Text>
    </View>
  )
}
