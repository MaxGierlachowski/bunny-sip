import { router } from 'expo-router'
import { ChevronLeft, Gift } from 'lucide-react-native'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { dayKey } from '@shared/index.ts'
import { PlusBadge } from '@/features/plus/plus-badge'
import { PlusButton } from '@/features/plus/plus-button'
import { useThemeColors } from '@/theme/colors'
import { Button, Icon, Text } from '@/components/ui'
import { openPlus, usePlus } from '@/features/plus/state'
import { useNow } from '@/features/today/use-now'
import { t } from '@/lib/lang'
import { useApp } from '@/store'
import { ChallengeCard } from './challenge-card'
import { daysLeftInMonth, mainPrize, monthName, nextMonthKey, prizeLine, useChallenges } from './challenges'

/** This month's three Plus challenges with progress and claim buttons, and a look at next month's prize. */
export function ChallengesScreen() {
  const insets = useSafeAreaInsets()
  const now = useNow()
  const plus = usePlus()
  const { legendary } = useThemeColors()
  const dayStart = useApp((s) => s.settings.dayStart)
  const todayKey = dayKey(now, dayStart)
  const challenges = useChallenges(todayKey)
  const daysLeft = daysLeftInMonth(todayKey)
  const done = challenges.filter((c) => c.done).length
  const next = nextMonthKey(todayKey)
  const prize = mainPrize(next)

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-2 px-5 py-2">
        <Button
          variant="ghost"
          size="icon"
          icon={ChevronLeft}
          accessibilityLabel={t('Zurück', 'Back')}
          className="bg-card shadow-soft dark:border dark:border-border dark:shadow-none"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/burrow'))}
          haptic="select"
        />
        <Text variant="headline" accessibilityRole="header" className="flex-1 text-center font-display text-[22px] leading-[28px]">
          Challenges
        </Text>
        <View className="size-12" />
      </View>
      <ScrollView contentContainerClassName="gap-4 px-5 pt-3" contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <View className="flex-row items-center gap-3">
          <View className="flex-1 gap-0.5">
            <Text className="font-display text-[22px] leading-[28px]">{monthName(todayKey.slice(0, 7))}</Text>
            <Text variant="caption" className="text-[15px] leading-[20px]">
              {plus
                ? t(`${done} von 3 geschafft · noch ${daysLeft} Tage`, `${done} of 3 done · ${daysLeft} days left`)
                : t(`Mit Plus · noch ${daysLeft} Tage`, `With Plus · ${daysLeft} days left`)}
            </Text>
          </View>
          <PlusBadge className="self-center" tone="soft" />
        </View>

        {challenges.map((c) => (
          <ChallengeCard key={c.key} challenge={c} daysLeft={daysLeft} locked={!plus} onPress={plus ? undefined : () => openPlus('challenges')} />
        ))}

        {!plus && <PlusButton size="md" label={t('Mit Plus mitmachen', 'Join with Plus')} onPress={() => openPlus('challenges')} />}

        <View className="mt-2 flex-row items-center gap-3 rounded-card border-2 border-dashed border-border p-4">
          <View className={`size-11 items-center justify-center rounded-2xl bg-legendary-ground`}>
            <Icon as={Gift} size={22} color={legendary} />
          </View>
          <View className="flex-1 gap-0.5">
            <Text variant="headline">{t(`Neue Challenges am 1. ${monthName(next)}`, `New challenges on ${monthName(next)} 1`)}</Text>
            {prize && (
              <Text variant="caption" className="text-[14px] leading-[18px]">
                {prizeLine(prize)}
              </Text>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  )
}
