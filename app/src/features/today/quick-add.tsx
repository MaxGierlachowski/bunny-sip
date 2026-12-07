import { router } from 'expo-router'
import { Plus } from 'lucide-react-native'
import { View } from 'react-native'
import type { Cup, Units } from '@shared/index.ts'
import { Icon, PressableScale, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'
import { drinkIcon, drinkTint } from './drink-icons'
import { amountLabel, entryTitle } from './format'
import { logWithUndo } from './log'

/**
 * The favourite cups as big one-tap buttons (the first one is the prominent action), plus "More" for the drink sheet.
 * Tiles wrap onto two rows at large text sizes.
 */
export function QuickAdd({ cups, units }: { cups: Cup[]; units: Units }) {
  return (
    <View className="flex-row flex-wrap gap-2.5">
      {cups.slice(0, 3).map((cup, i) => (
        <CupTile key={cup.id} cup={cup} units={units} primary={i === 0} />
      ))}
      <PressableScale
        haptic="select"
        accessibilityLabel={t('Anderes Getränk eintragen', 'Log another drink')}
        onPress={() => router.push('/drink')}
        className="min-h-[96px] min-w-[72px] flex-1 basis-[20%] items-center justify-center gap-1.5 rounded-card border-2 border-dashed border-input px-1 py-3"
      >
        <View className="size-10 items-center justify-center rounded-full bg-secondary">
          <Icon as={Plus} size={24} strokeWidth={2.75} />
        </View>
        <Text variant="label" className="text-center text-[15px]">
          {t('Mehr', 'More')}
        </Text>
      </PressableScale>
    </View>
  )
}

function CupTile({ cup, units, primary }: { cup: Cup; units: Units; primary: boolean }) {
  return (
    <PressableScale
      haptic={false}
      accessibilityLabel={t(`${entryTitle(cup.amountMl, cup.drink, units)} eintragen`, `Add ${entryTitle(cup.amountMl, cup.drink, units)}`)}
      onPress={() => logWithUndo({ drink: cup.drink, amountMl: cup.amountMl })}
      className={cn(
        'min-h-[96px] min-w-[72px] flex-1 basis-[20%] items-center justify-center gap-1.5 rounded-card px-1 py-3',
        primary ? 'bg-primary' : 'bg-card shadow-soft dark:border dark:border-border dark:shadow-none',
      )}
    >
      <View className={cn('size-10 items-center justify-center rounded-full', primary && 'bg-white/70')} style={primary ? undefined : { backgroundColor: drinkTint(cup.drink) }}>
        <Icon as={drinkIcon(cup.drink)} size={22} color={primary ? 'primaryForeground' : 'foreground'} />
      </View>
      <View className="items-center">
        <Text variant="label" className={cn('text-center text-[15px]', primary && 'text-primary-foreground')}>
          {amountLabel(cup.amountMl, units)}
        </Text>
        <Text variant="caption" className={cn('text-center', primary && 'text-primary-foreground/80')} numberOfLines={1}>
          {cup.name}
        </Text>
      </View>
    </PressableScale>
  )
}
