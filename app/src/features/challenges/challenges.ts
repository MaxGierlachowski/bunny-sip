import { router } from 'expo-router'
import { Leaf, Sparkles, Sunrise, Target, type LucideIcon } from 'lucide-react-native'
import { addDays, challengeProgress, challengeReward, challengesFor, closedBoxes, dayKey, type ChallengeKind } from '@shared/index.ts'
import { outfitName } from '@/features/burrow/outfits'
import { isPlusActive } from '@/features/plus/state'
import { keyDate, locale } from '@/features/today/format'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import { useApp } from '@/store'

export const CHALLENGE_ICON: Record<ChallengeKind, LucideIcon> = { 'tea-week': Leaf, 'early-bird': Sunrise, rainbow: Sparkles, steady: Target }

export function challengeTitle(id: ChallengeKind): string {
  return { 'tea-week': t('Teewoche', 'Tea week'), 'early-bird': t('Frühaufsteher', 'Early bird'), rainbow: t('Regenbogen', 'Rainbow'), steady: t('Dranbleiber', 'Keep going') }[id]
}

export function challengeText(id: ChallengeKind, target: number): string {
  switch (id) {
    case 'tea-week':
      return t(`An ${target} Tagen einen Tee trinken`, `Drink a tea on ${target} days`)
    case 'early-bird':
      return t(`${target} Mal vor 9 Uhr ein Glas Wasser`, `A glass of water before 9 am, ${target} times`)
    case 'rainbow':
      return t(`${target} verschiedene Getränke probiert`, `Try ${target} different drinks`)
    case 'steady':
      return t(`An ${target} Tagen dein Tagesziel erreichen`, `Reach your daily goal on ${target} days`)
  }
}

/** "Dezember" of a "YYYY-MM" month. */
export const monthName = (monthKey: string) => keyDate(`${monthKey}-01`).toLocaleDateString(locale, { month: 'long' })

/** Days left in the month after `todayKey`. */
export function daysLeftInMonth(todayKey: string): number {
  const date = keyDate(todayKey)
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate() - date.getDate()
}

/** First day of the next month as a day key. */
export const nextMonthKey = (todayKey: string) => addDays(todayKey, daysLeftInMonth(todayKey) + 1).slice(0, 7)

/** The legendary prize of a month's first challenge. */
export function mainPrize(monthKey: string): string | null {
  const reward = challengesFor(monthKey)[0]?.reward
  return reward?.kind === 'item' ? reward.id : null
}

/** The prizes in the German dative: "Mit dem Mondumhang". */
const PRIZE_DE: Record<string, string> = { 'star-crown': 'der Sternenkrone', dragon: 'dem Drachenkostüm', 'rainbow-wings': 'den Regenbogenflügeln', 'moon-cape': 'dem Mondumhang' }

/** "Mit dem Mondumhang als Hauptpreis." */
export const prizeLine = (id: string) => t(`Mit ${PRIZE_DE[id] ?? outfitName(id)} als Hauptpreis.`, `With the ${outfitName(id)} as the main prize.`)

/** This month's challenges with progress, and whether a won box is still waiting to be opened. */
export function useChallenges(todayKey: string) {
  const entries = useApp((s) => s.entries)
  const settings = useApp((s) => s.settings)
  const store = useApp((s) => s.store)
  const closed = closedBoxes(settings, store)
  return challengeProgress(entries, settings, todayKey).map((c) => ({ ...c, boxClosed: closed.includes(`challenge:${c.key}`) }))
}

export const openChallengeBox = (key: string) => router.push({ pathname: '/box', params: { source: `challenge:${key}` } })

/** Claims a challenge of this month once it is done and only with Plus; a mystery box opens right away. */
export function claimChallenge(key: string) {
  const { entries, settings, updateSettings } = useApp.getState()
  const challenge = challengeProgress(entries, settings, dayKey(new Date(), settings.dayStart)).find((c) => c.key === key)
  if (!challenge?.done || challenge.claimed || !isPlusActive()) return
  updateSettings({ challenges: [...(settings.challenges ?? []), key] })
  haptic.success()
  if (challengeReward(key)?.kind === 'box') openChallengeBox(key)
}
