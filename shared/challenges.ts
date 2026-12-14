/**
 * Plus challenges: three every month, checked against the history of that month.
 * A won challenge is claimed once (Settings.challenges) and pays a legendary item, a mystery box or coins.
 */
import { dayKey } from './day.ts'
import { totalsByDay } from './stats.ts'
import type { DrinkEntry, Settings } from './types.ts'

export type ChallengeKind = 'tea-week' | 'early-bird' | 'rainbow' | 'steady'
export type ChallengeReward = { kind: 'item'; id: string } | { kind: 'box' } | { kind: 'coins'; coins: number }
export type Challenge = { id: ChallengeKind; target: number; reward: ChallengeReward }
export type ChallengeProgress = Challenge & { monthKey: string; key: string; count: number; done: boolean; claimed: boolean }

const KINDS: ChallengeKind[] = ['tea-week', 'early-bird', 'rainbow', 'steady']
const TARGETS: Record<ChallengeKind, number> = { 'tea-week': 5, 'early-bird': 7, rainbow: 7, steady: 20 }
/** The main prize rotates through the legendary outfits, starting with December 2026. */
const PRIZES = ['dragon', 'moon-cape', 'star-crown', 'rainbow-wings']
const FIRST_MONTH = { year: 2026, month: 12 }
export const CHALLENGE_COINS = 100

/** "YYYY-MM" of a day key. */
export const monthOf = (key: string) => key.slice(0, 7)

/** The three challenges of a month: the first wins a legendary item, the second a mystery box, the third coins. */
export function challengesFor(monthKey: string): Challenge[] {
  const [year, month] = monthKey.split('-').map(Number)
  const index = Math.max(0, (year - FIRST_MONTH.year) * 12 + month - FIRST_MONTH.month)
  const kinds = [0, 1, 2].map((i) => KINDS[(index + i) % KINDS.length])
  const rewards: ChallengeReward[] = [{ kind: 'item', id: PRIZES[index % PRIZES.length] }, { kind: 'box' }, { kind: 'coins', coins: CHALLENGE_COINS }]
  return kinds.map((id, i) => ({ id, target: TARGETS[id], reward: rewards[i] }))
}

/** Reward of a claim key "YYYY-MM:challengeId", undefined for unknown keys. */
export function challengeReward(key: string): ChallengeReward | undefined {
  const [monthKey, id] = key.split(':')
  return challengesFor(monthKey).find((c) => c.id === id)?.reward
}

/** Progress of this month's challenges for the day `todayKey`. */
export function challengeProgress(entries: DrinkEntry[], settings: Settings, todayKey: string): ChallengeProgress[] {
  const monthKey = monthOf(todayKey)
  const live = entries.filter((e) => !e.deletedAt)
  const inMonth = live.filter((e) => monthOf(dayKey(new Date(e.loggedAt), settings.dayStart)) === monthKey)
  const claimed = new Set(settings.challenges ?? [])
  return challengesFor(monthKey).map((challenge) => {
    const count = Math.min(challenge.target, countFor(challenge.id, inMonth, live, settings, monthKey))
    const key = `${monthKey}:${challenge.id}`
    return { ...challenge, monthKey, key, count, done: count >= challenge.target, claimed: claimed.has(key) }
  })
}

function countFor(kind: ChallengeKind, inMonth: DrinkEntry[], all: DrinkEntry[], settings: Settings, monthKey: string): number {
  const days = (list: DrinkEntry[]) => new Set(list.map((e) => dayKey(new Date(e.loggedAt), settings.dayStart))).size
  switch (kind) {
    case 'tea-week':
      return days(inMonth.filter((e) => e.drink === 'tea'))
    case 'early-bird':
      return inMonth.filter((e) => e.drink === 'water' && new Date(e.loggedAt).getHours() < 9).length
    case 'rainbow':
      return new Set(inMonth.map((e) => e.drink)).size
    case 'steady':
      return [...totalsByDay(all, settings.dayStart)].filter(([key, ml]) => monthOf(key) === monthKey && ml >= settings.goalMl).length
  }
}
