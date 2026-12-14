import { Image } from 'expo-image'
import { View } from 'react-native'
import { itemArt } from '@/components/bunny/art'
import { PressableScale, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'
import { useThemeColors } from '@/theme/colors'
import { BestRibbon } from './coin-pack'

/** The gift box picture with a ×N bubble. */
export function BoxArt({ count, size = 60 }: { count?: number; size?: number }) {
  const card = useThemeColors().card
  return (
    <View className="items-center justify-center rounded-2xl bg-epic-ground" style={{ width: size, height: size }}>
      <Image source={itemArt['mystery-box']} style={{ width: size * 0.86, height: size * 0.86 }} contentFit="contain" accessibilityElementsHidden />
      {count !== undefined && (
        <View className="absolute -right-1.5 -bottom-1 h-[22px] min-w-[22px] items-center justify-center rounded-full bg-epic px-[5px]" style={{ boxShadow: `0 0 0 2px ${card}` }}>
          <Text className="font-sans-extrabold text-[12px] text-white">×{count}</Text>
        </View>
      )}
    </View>
  )
}

type Props = { count: number; per: string; price: string | null; best?: boolean; disabled?: boolean; onPress: () => void }

/** A mystery box offer row: the box with ×N, title, price per box and the store price. Shown right above the odds. */
export function BoxOffer({ count, per, price, best, disabled, onPress }: Props) {
  const title = count === 1 ? t('1 Mystery Box', '1 mystery box') : t(`${count} Mystery Boxen`, `${count} mystery boxes`)
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || !price}
      accessibilityLabel={`${title}, ${per}, ${price ?? '…'}`}
      className={cn('flex-row items-center gap-3.5 rounded-[20px] border-2 bg-card py-3 pr-3.5 pl-3 shadow-soft dark:shadow-none', best ? 'border-coin-light' : 'border-transparent dark:border-border')}
    >
      {best && <BestRibbon className="right-4" />}
      <BoxArt count={count} />
      <View className="flex-1 gap-px">
        <Text className="font-sans-extrabold text-[16px] leading-[21px]">{title}</Text>
        <Text className="font-sans-semibold text-[13px] leading-[18px] text-muted-foreground">{per}</Text>
      </View>
      <View className="h-[38px] min-w-[76px] items-center justify-center rounded-xl bg-secondary px-3">
        <Text className="font-sans-extrabold text-[15px]">{price ?? '…'}</Text>
      </View>
    </PressableScale>
  )
}
