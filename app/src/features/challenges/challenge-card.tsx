import { Check, Gift } from 'lucide-react-native'
import { View } from 'react-native'
import type { ChallengeProgress, ChallengeReward } from '@shared/index.ts'
import { Coin } from '@/components/bunny/Coin'
import { PlusBadge } from '@/features/plus/plus-badge'
import { PlusButton } from '@/features/plus/plus-button'
import { RarityPill } from '@/features/plus/rarity'
import { useThemeColors } from '@/theme/colors'
import { Icon, PressableScale, ProgressBar, Text } from '@/components/ui'
import { outfitName } from '@/features/burrow/outfits'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'
import { CHALLENGE_ICON, challengeText, challengeTitle, claimChallenge, monthName, openChallengeBox } from './challenges'

type Props = {
  challenge: ChallengeProgress & { boxClosed: boolean }
  daysLeft: number
  /** Free users see the challenge and its reward, without a counter. */
  locked?: boolean
  onPress?: () => void
}

/** One monthly challenge: progress, its reward and the claim button once it is done (Doop ChallengeCard). */
export function ChallengeCard({ challenge: c, daysLeft, locked, onPress }: Props) {
  const { plus } = useThemeColors()
  const title = challengeTitle(c.id)
  const label = locked ? t(`${title}, nur mit Plus`, `${title}, Plus only`) : `${title}, ${c.count} / ${c.target}${c.claimed ? `, ${t('abgeholt', 'claimed')}` : ''}`
  const status = locked ? (
    monthName(c.monthKey)
  ) : c.claimed && c.boxClosed ? (
    <Text onPress={() => openChallengeBox(c.key)} accessibilityRole="button" className={'font-sans-bold text-[13px] text-plus'}>
      {t('Box öffnen', 'Open box')}
    </Text>
  ) : c.claimed ? (
    t('abgeholt', 'claimed')
  ) : (
    t(`noch ${daysLeft} ${daysLeft === 1 ? 'Tag' : 'Tage'}`, `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`)
  )

  const body = (
    <>
      <View className="flex-row items-center gap-3" style={{ opacity: locked ? 0.5 : 1 }}>
        <View className={cn('size-11 items-center justify-center rounded-2xl', c.done && !locked ? 'bg-mint/20' : 'bg-plus-ground')}>
          <Icon as={CHALLENGE_ICON[c.id]} size={22} color={c.done && !locked ? 'mint' : plus} />
        </View>
        <View className="flex-1 gap-0.5">
          <Text variant="headline">{title}</Text>
          <Text variant="caption" className="text-[14px] leading-[18px]">
            {challengeText(c.id, c.target)}
          </Text>
        </View>
        {locked ? null : c.claimed ? (
          <View className="size-7 items-center justify-center rounded-full bg-mint">
            <Icon as={Check} size={16} strokeWidth={3} color="card" />
          </View>
        ) : (
          <Text className="font-display text-[18px] leading-[22px]">
            {c.count} / {c.target}
          </Text>
        )}
      </View>
      {locked && (
        <View className="absolute top-4 right-4">
          <PlusBadge className="self-center" />
        </View>
      )}
      {locked ? <View className="h-2 rounded-full bg-muted" /> : <ProgressBar value={c.count / c.target} color="mint" className="h-2" />}
      {!locked && !onPress && c.done && !c.claimed && <PlusButton size="md" label={t('Belohnung abholen', 'Claim reward')} onPress={() => claimChallenge(c.key)} />}
      <View className="flex-row items-center gap-2 border-t border-dashed border-border pt-3">
        <Text variant="caption" className="font-sans-bold text-[12px]">
          {t('Belohnung', 'Reward')}
        </Text>
        <RewardPill reward={c.reward} />
        <View className="flex-1" />
        {typeof status === 'string' ? (
          <Text variant="caption" className="font-sans-bold text-[12px]">
            {status}
          </Text>
        ) : (
          status
        )}
      </View>
    </>
  )
  const className = 'gap-3 rounded-card bg-card p-4 shadow-soft dark:border dark:border-border dark:shadow-none'
  // On the challenges screen the card is no button, so the claim button inside stays reachable.
  return onPress ? (
    <PressableScale onPress={onPress} haptic="select" accessibilityLabel={label} className={className}>
      {body}
    </PressableScale>
  ) : (
    <View className={className}>
      {body}
    </View>
  )
}

export function RewardPill({ reward }: { reward: ChallengeReward }) {
  const { plus } = useThemeColors()
  if (reward.kind === 'item') return <RarityPill rarity="legendary" label={outfitName(reward.id)} />
  if (reward.kind === 'box')
    return (
      <View className={'flex-row items-center gap-1 rounded-full px-2.5 py-0.5 bg-plus-ground'}>
        <Icon as={Gift} size={12} strokeWidth={2.75} color={plus} />
        <Text className={'font-sans-bold text-[11px] uppercase leading-[16px] tracking-wider text-plus'}>{t('1 Mystery Box', '1 mystery box')}</Text>
      </View>
    )
  return (
    <View className="flex-row items-center gap-1">
      <Coin size={14} />
      <Text className="font-sans-bold text-[13px]">{reward.coins}</Text>
    </View>
  )
}
