import { Image } from 'expo-image'
import { View } from 'react-native'
import { Coin } from '@/components/bunny/Coin'
import { itemArt } from '@/components/bunny/art'
import { PressableScale, Text } from '@/components/ui'
import { locale } from '@/features/today/format'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'

/** Ribbon on the pack or box offer with the most per euro. Honest: only there, no fake discounts. */
export const BestRibbon = ({ className }: { className?: string }) => (
  <View className={cn('absolute -top-2.5 h-5 justify-center rounded-full bg-coin-light px-2', className)}>
    <Text className="font-sans-extrabold text-[10.5px] text-[#3B2F3A]">{t('Bester Wert', 'Best value')}</Text>
  </View>
)

type Props = { art: 'small' | 'medium' | 'large'; coins: number; plusCoins: number; price: string | null; best?: boolean; disabled?: boolean; onPress: () => void }

/** A coin pack tile: painted coins, the amount, the Plus bonus and the store price in a pill. Coins never expire. */
export function CoinPack({ art, coins, plusCoins, price, best, disabled, onPress }: Props) {
  const amount = coins.toLocaleString(locale)
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || !price}
      accessibilityLabel={t(`${amount} Münzen für ${price ?? '…'}`, `${amount} coins for ${price ?? '…'}`)}
      className={cn('flex-1 items-center gap-1 rounded-card border-2 bg-card px-1.5 pt-3.5 pb-2.5 shadow-soft dark:shadow-none', best ? 'border-coin-light' : 'border-transparent dark:border-border')}
    >
      {best && <BestRibbon />}
      <Image source={itemArt[`coins-${art}`]} style={{ width: 76, height: 76 }} contentFit="contain" accessibilityElementsHidden />
      <View className="flex-row items-center gap-[5px]">
        <Coin size={18} />
        <Text className="font-display text-[20px] leading-[25px]">{amount}</Text>
      </View>
      <Text className="font-sans-extrabold text-[11px] leading-[14px] text-plus">{t(`Plus: ${plusCoins.toLocaleString(locale)}`, `Plus: ${plusCoins.toLocaleString(locale)}`)}</Text>
      <View className="mt-1 h-[34px] items-center justify-center self-stretch rounded-xl bg-secondary">
        <Text className="font-sans-extrabold text-[15px]">{price ?? '…'}</Text>
      </View>
    </PressableScale>
  )
}
