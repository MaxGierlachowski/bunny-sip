/** What a user shares with friends: today's progress, the week's path, the streak and the coins. */
import { dayKey } from './day.ts'
import { rewards, weekPath } from './rewards.ts'
import { streak, todayStats } from './stats.ts'
import type { DrinkEntry, FriendStatus, Settings } from './types.ts'

export function friendStatus(entries: DrinkEntry[], settings: Settings, now: Date): FriendStatus {
  const today = dayKey(now, settings.dayStart)
  const week = weekPath(entries, settings, today)
  const { earned, spent } = rewards(entries, settings)
  return {
    dayKey: today,
    todayMl: todayStats(entries, settings, now).drankMl,
    goalMl: settings.goalMl,
    weekKey: week.weekKey,
    weekWalked: week.walked,
    streakDays: streak(entries, settings, now).current,
    coins: earned - spent,
    updatedAt: now.toISOString(),
  }
}

/** Share of the daily goal, 0..1, counting only a status from `todayKey` (a friend who has not synced today has 0). */
export function todayShare(status: FriendStatus | null, todayKey: string): number {
  if (!status || status.dayKey !== todayKey || status.goalMl <= 0) return 0
  return Math.min(1, status.todayMl / status.goalMl)
}
