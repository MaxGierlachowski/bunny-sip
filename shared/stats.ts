/** Daily totals, pace, bunny mood, the forgiving streak and history stats. Tombstones are always ignored. */
import { DRINK_IDS } from './types.ts'
import type { DrinkEntry, DrinkId, Settings } from './types.ts'
import { effectiveMl } from './drinks.ts'
import { dayKey, dayTime, keysBetween, weekKeys } from './day.ts'

export type BunnyStatus = 'sleepy' | 'thirsty' | 'happy' | 'celebrating'

export type TodayStats = {
  dayKey: string
  drankMl: number
  goalMl: number
  remainingMl: number
  /** Share of the goal, 0..1. */
  progress: number
  /** Where the user should be by now. */
  paceMl: number
  status: BunnyStatus
}

export type Streak = {
  /** Goal days in the running streak (frozen days keep it alive but do not count). */
  current: number
  best: number
  freezesAvailable: number
  /** Missed days saved by a carrot freeze, oldest first. */
  frozenDays: string[]
}

export type DaySummary = { key: string; ml: number; reached: boolean }

export type WeekSummary = { days: DaySummary[]; totalMl: number; averageMl: number; goalDays: number }

/** Drop behind pace by more than this and the bunny gets thirsty. */
export const THIRSTY_MARGIN_ML = 300
/** Bunny stays sleepy this long after wake time while nothing was logged. */
export const SLEEPY_MS = 2 * 3_600_000
export const FREEZE_EVERY_DAYS = 7
export const MAX_FREEZES = 2

/** Entries that are not deleted. */
export function activeEntries(entries: DrinkEntry[]): DrinkEntry[] {
  return entries.filter((e) => !e.deletedAt)
}

/** Share of the goal reached, clamped to 0..1. */
export function progress(drankMl: number, goalMl: number): number {
  if (goalMl <= 0) return 0
  return Math.min(1, Math.max(0, drankMl / goalMl))
}

/** Effective ml per day key. Days without entries are missing. */
export function totalsByDay(entries: DrinkEntry[], dayStart: string): Map<string, number> {
  const totals = new Map<string, number>()
  for (const e of activeEntries(entries)) {
    const key = dayKey(new Date(e.loggedAt), dayStart)
    totals.set(key, (totals.get(key) ?? 0) + effectiveMl(e))
  }
  return totals
}

/** Active entries of one day, oldest first. */
export function entriesForDay(entries: DrinkEntry[], key: string, dayStart: string): DrinkEntry[] {
  return activeEntries(entries)
    .filter((e) => dayKey(new Date(e.loggedAt), dayStart) === key)
    .sort((a, b) => Date.parse(a.loggedAt) - Date.parse(b.loggedAt))
}

/** Target amount by now: 0 before wake, rising linearly to the goal at sleep time. */
export function paceMl(settings: Settings, now: Date): number {
  const key = dayKey(now, settings.dayStart)
  const wake = dayTime(key, settings.wake, settings.dayStart).getTime()
  const sleep = dayTime(key, settings.sleep, settings.dayStart).getTime()
  const t = now.getTime()
  if (t < wake) return 0
  if (t >= sleep) return settings.goalMl
  return Math.round((settings.goalMl * (t - wake)) / (sleep - wake))
}

/** Everything the Today screen shows. */
export function todayStats(entries: DrinkEntry[], settings: Settings, now: Date): TodayStats {
  const key = dayKey(now, settings.dayStart)
  const drankMl = totalsByDay(entries, settings.dayStart).get(key) ?? 0
  const goalMl = settings.goalMl
  const pace = paceMl(settings, now)
  const wake = dayTime(key, settings.wake, settings.dayStart).getTime()
  return {
    dayKey: key,
    drankMl,
    goalMl,
    remainingMl: Math.max(0, goalMl - drankMl),
    progress: progress(drankMl, goalMl),
    paceMl: pace,
    status: bunnyStatus(drankMl, goalMl, pace, now.getTime() < wake + SLEEPY_MS),
  }
}

/** Mood: celebrating at the goal, sleepy in the morning before the first sip, thirsty when well behind pace. */
export function bunnyStatus(drankMl: number, goalMl: number, paceMl: number, isMorning: boolean): BunnyStatus {
  if (goalMl > 0 && drankMl >= goalMl) return 'celebrating'
  if (drankMl === 0 && isMorning) return 'sleepy'
  if (drankMl < paceMl - THIRSTY_MARGIN_ML) return 'thirsty'
  return 'happy'
}

/** Day keys where the goal was reached. */
export function goalDayKeys(entries: DrinkEntry[], settings: Settings): string[] {
  return [...totalsByDay(entries, settings.dayStart)]
    .filter(([, ml]) => ml >= settings.goalMl)
    .map(([key]) => key)
    .sort()
}

/**
 * Forgiving streak (PLAN 2.1.3): every 7 consecutive goal days earn a carrot freeze (max 2 stored),
 * a missed day uses one automatically. Today only counts once reached and never breaks the streak.
 */
export function streak(entries: DrinkEntry[], settings: Settings, today: Date): Streak {
  const result: Streak = { current: 0, best: 0, freezesAvailable: 0, frozenDays: [] }
  const totals = totalsByDay(entries, settings.dayStart)
  const todayKey = dayKey(today, settings.dayStart)
  const first = [...totals.keys()].sort()[0]
  if (!first) return result
  let run = 0
  for (const key of keysBetween(first, todayKey)) {
    if ((totals.get(key) ?? 0) >= settings.goalMl) {
      result.current++
      result.best = Math.max(result.best, result.current)
      run++
      if (run % FREEZE_EVERY_DAYS === 0) result.freezesAvailable = Math.min(MAX_FREEZES, result.freezesAvailable + 1)
    } else if (key !== todayKey) {
      run = 0
      if (result.freezesAvailable > 0) {
        result.freezesAvailable--
        result.frozenDays.push(key)
      } else {
        result.current = 0
      }
    }
  }
  return result
}

/** Totals of the Monday based week containing key. */
export function weekSummary(entries: DrinkEntry[], settings: Settings, key: string): WeekSummary {
  const totals = totalsByDay(entries, settings.dayStart)
  const days = weekKeys(key).map((k) => {
    const ml = totals.get(k) ?? 0
    return { key: k, ml, reached: ml >= settings.goalMl }
  })
  const totalMl = days.reduce((sum, d) => sum + d.ml, 0)
  return { days, totalMl, averageMl: Math.round(totalMl / days.length), goalDays: days.filter((d) => d.reached).length }
}

/** Days from the first to the last logged day, gaps included. */
export function trackedDays(entries: DrinkEntry[], dayStart: string): string[] {
  const keys = [...totalsByDay(entries, dayStart).keys()].sort()
  return keys.length ? keysBetween(keys[0], keys[keys.length - 1]) : []
}

/** Average effective ml per day over the given keys (default: every tracked day), 0 without days. */
export function averagePerDay(entries: DrinkEntry[], dayStart: string, keys = trackedDays(entries, dayStart)): number {
  if (!keys.length) return 0
  const totals = totalsByDay(entries, dayStart)
  return Math.round(keys.reduce((sum, k) => sum + (totals.get(k) ?? 0), 0) / keys.length)
}

/** Share of the given days (default: every tracked day) that reached the goal, 0..1. */
export function goalHitRate(entries: DrinkEntry[], settings: Settings, keys = trackedDays(entries, settings.dayStart)): number {
  if (!keys.length) return 0
  const totals = totalsByDay(entries, settings.dayStart)
  return keys.filter((k) => (totals.get(k) ?? 0) >= settings.goalMl).length / keys.length
}

/** Most logged drink by number of entries, ties go to the larger volume, then catalog order. Null without entries. */
export function favouriteDrink(entries: DrinkEntry[]): DrinkId | null {
  const count = new Map<DrinkId, { n: number; ml: number }>()
  for (const e of activeEntries(entries)) {
    const c = count.get(e.drink) ?? { n: 0, ml: 0 }
    count.set(e.drink, { n: c.n + 1, ml: c.ml + e.amountMl })
  }
  let best: DrinkId | null = null
  for (const id of DRINK_IDS) {
    const c = count.get(id)
    const b = best && count.get(best)
    if (c && (!b || c.n > b.n || (c.n === b.n && c.ml > b.ml))) best = id
  }
  return best
}
