import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { BUDDY_IDS, EMOTE_IDS, SHOP, type Settings } from '@shared/index.ts'
import { PlusBadge } from '@/features/plus/plus-badge'
import { RarityPill } from '@/features/plus/rarity'
import { Text } from '@/components/ui'
import { ChallengeCard } from '@/features/challenges/challenge-card'
import { challengeTitle, daysLeftInMonth, monthName, nextMonthKey, useChallenges } from '@/features/challenges/challenges'
import { openPlus } from '@/features/plus/state'
import type { EmoteChoice } from '@/features/today/emote-picker'
import { t } from '@/lib/lang'
import { useApp } from '@/store'
import { OutfitGrid } from './outfit-grid'
import type { ItemStatus } from './outfits'

/** Legendary outfits in price order. */
export const LEGENDARY_ITEMS = SHOP.filter((item) => item.plus).map((item) => item.id)
const BUDDY_TILES = ['bunny', ...BUDDY_IDS]
const EMOTE_TILES = ['hop', ...EMOTE_IDS]

type Props = {
  name: string
  fur?: string | null
  plus: boolean
  todayKey: string
  statusOf: (id: string) => ItemStatus
  onBuy: (id: string) => void
  /** Puts on a buddy or an outfit (with a hop). */
  onWear: (patch: Partial<Settings>) => void
  /** The emote shown on the burrow bunny right now, 'hop' for none. */
  emote: string
  onEmote: (id: EmoteChoice) => void
}

/** Hasenbau sections of Plus: drink buddies, legendary outfits, emotes and this month's challenge. Free users see them locked. */
export function PlusSections({ name, fur, plus, todayKey, statusOf, onBuy, onWear, emote, onEmote }: Props) {
  const buddy = useApp((s) => s.settings.buddy)
  const outfit = useApp((s) => s.settings.outfit)
  const challenges = useChallenges(todayKey)
  const challenge = challenges.find((c) => !c.claimed) ?? challenges[0]
  const prize = challenges.find((c) => c.reward.kind === 'item')
  const plusOnly = (id: string): ItemStatus => (plus || id === 'bunny' || id === 'hop' ? { kind: 'owned' } : { kind: 'plus' })
  const legendaryStatus = (id: string): ItemStatus => {
    const status = statusOf(id)
    const won = prize?.reward.kind === 'item' && prize.reward.id === id
    return status.kind === 'legendary' && won ? { ...status, hint: t(`oder ${challengeTitle(prize.id)}`, `or ${challengeTitle(prize.id)}`) } : status
  }

  return (
    <>
      <Section
        title={t('Trinkbuddy', 'Drink buddy')}
        badge={<PlusBadge className="self-center" tone={plus ? 'solid' : 'soft'} />}
        caption={plus ? t('Wer trinkt heute mit dir? Outfits passen nur dem Hasen.', 'Who drinks with you today? Outfits only fit the bunny.') : t(`${name} bleibt immer dein Hase. Mit Plus trinken auch Katze, Lama und Shiba mit.`, `${name} always stays your bunny. With Plus, cat, llama and Shiba drink along too.`)}
      >
        <OutfitGrid items={BUDDY_TILES} kind="buddy" columns={4} selected={(plus && buddy) || 'bunny'} fur={fur} statusOf={plusOnly} onSelect={(id) => onWear({ buddy: id === 'bunny' ? null : id })} />
      </Section>

      <Section
        title={t('Legendär', 'Legendary')}
        badge={<RarityPill rarity="legendary" className="self-center" />}
        caption={plus ? t(`Jeden Monat ein neues Stück. Nächstes am 1. ${monthName(nextMonthKey(todayKey))}.`, `A new piece every month. Next one on ${monthName(nextMonthKey(todayKey))} 1.`) : t('Die seltenste Stufe. Mit Plus kaufst du sie mit Münzen oder gewinnst sie in Challenges.', 'The rarest tier. With Plus you buy them with coins or win them in challenges.')}
      >
        <OutfitGrid items={LEGENDARY_ITEMS} kind="outfit" selected={outfit} fur={fur} statusOf={legendaryStatus} onSelect={(id) => onWear({ outfit: id })} onBuy={onBuy} />
      </Section>

      <Section title={t('Emotes', 'Emotes')} badge={<PlusBadge className="self-center" tone={plus ? 'solid' : 'soft'} />} caption={t(`Tippe ${name} auf Heute an.`, `Tap ${name} on Today.`)}>
        <OutfitGrid items={EMOTE_TILES} kind="emote" columns={4} selected={emote} fur={fur} statusOf={plusOnly} onSelect={(id) => onEmote(id as EmoteChoice)} />
      </Section>

      {challenge && (
        <Section
          title="Challenges"
          badge={<PlusBadge className="self-center" tone={plus ? 'solid' : 'soft'} />}
          action={
            plus && (
              <Text accessibilityRole="link" onPress={() => router.push('/challenges')} className={`font-sans-bold text-[15px] text-plus`}>
                {t('Alle 3', 'All 3')}
              </Text>
            )
          }
        >
          <ChallengeCard challenge={challenge} daysLeft={daysLeftInMonth(todayKey)} locked={!plus} onPress={() => (plus ? router.push('/challenges') : openPlus('challenges'))} />
        </Section>
      )}
    </>
  )
}

/** A Hasenbau section: title with a badge, an optional caption and link, then its content. */
export function Section({ title, badge, caption, action, children }: { title: string; badge?: ReactNode; caption?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <Text variant="headline" accessibilityRole="header" className="text-[20px] leading-[26px]">
            {title}
          </Text>
          {badge}
        </View>
        {action}
      </View>
      {caption && (
        <Text variant="caption" className="-mt-1 text-[15px] leading-[20px]">
          {caption}
        </Text>
      )}
      {children}
    </View>
  )
}
