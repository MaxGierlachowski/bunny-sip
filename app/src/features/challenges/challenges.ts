import { router } from 'expo-router'
import { Leaf, Rainbow, Sunrise, Target, type LucideIcon } from 'lucide-react-native'
import { addDays, challengeProgress, challengeReward, challengesFor, closedBoxes, type ChallengeKind } from '@shared/index.ts'
import { keyDate, locale } from '@/features/today/format'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import { useApp } from '@/store'

export const CHALLENGE_ICON: Record<ChallengeKind, LucideIcon> = { 'tea-week': Leaf, 'early-bird': Sunrise, rainbow: Rainbow, steady: Target }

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

/** This month's challenges with progress, and whether a won box is still waiting to be opened. */
export function useChallenges(todayKey: string) {
  const entries = useApp((s) => s.entries)
  const settings = useApp((s) => s.settings)
  const store = useApp((s) => s.store)
  const closed = closedBoxes(settings, store)
  return challengeProgress(entries, settings, todayKey).map((c) => ({ ...c, boxClosed: closed.includes(`challenge:${c.key}`) }))
}

export const openChallengeBox = (key: string) => router.push({ pathname: '/box', params: { source: `challenge:${key}` } })

/** Claims a done challenge once; a mystery box opens right away. */
export function claimChallenge(key: string) {
  const { settings, updateSettings } = useApp.getState()
  const claimed = settings.challenges ?? []
  if (claimed.includes(key)) return
  updateSettings({ challenges: [...claimed, key] })
  haptic.success()
  if (challengeReward(key)?.kind === 'box') openChallengeBox(key)
}
