import type { ReactNode } from 'react'
import { View } from 'react-native'
import type { Units } from '@shared/index.ts'
import { Coin } from '@/components/bunny/Coin'
import { Text } from '@/components/ui'
import { volumeLabel } from '@/features/today/format'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'

export function SectionTitle({ children, trailing }: { children: string; trailing?: ReactNode }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text variant="headline" accessibilityRole="header" className="text-[20px] leading-[26px]">
        {children}
      </Text>
      {trailing}
    </View>
  )
}

/** The gold coin and a number, like the coin chip on the weekly trail. */
export function CoinAmount({ amount, size = 18, className }: { amount: number; size?: number; className?: string }) {
  return (
    <View className={cn('flex-row items-center gap-1', className)}>
      <Coin size={size} />
      <Text className="font-sans-bold text-[15px] leading-[20px]">{amount.toLocaleString()}</Text>
    </View>
  )
}

/** "1,2 l / 2 l" in the user's units. */
export const volumeOfGoal = (ml: number, goalMl: number, units: Units) => `${volumeLabel(ml, units)} / ${volumeLabel(goalMl, units)}`

/** "2,5" daily goals. */
export const goalCount = (walked: number) => (Math.floor(walked * 10) / 10).toLocaleString(undefined, { maximumFractionDigits: 1 })

export const daysLabel = (n: number) => (n === 1 ? t('1 Tag', '1 day') : t(`${n} Tage`, `${n} days`))
