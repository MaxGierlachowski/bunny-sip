/** Test helpers only, not exported from index.ts. */
import { defaultSettings } from './goal.ts'
import type { DrinkEntry, DrinkId, Settings } from './types.ts'

let seq = 0

/** Local date (month is 1 based, unlike Date). */
export function local(y: number, m: number, d: number, h = 12, min = 0): Date {
  return new Date(y, m - 1, d, h, min)
}

/** A drink entry logged at the given time. */
export function entry(at: Date, amountMl = 250, drink: DrinkId = 'water', extra: Partial<DrinkEntry> = {}): DrinkEntry {
  seq++
  const iso = at.toISOString()
  return { id: `e${String(seq).padStart(4, '0')}`, drink, amountMl, loggedAt: iso, updatedAt: iso, deletedAt: null, ...extra }
}

/** One goal reaching entry (2000 ml water at noon) per given day of month. */
export function goalDays(y: number, m: number, days: number[], ml = 2000): DrinkEntry[] {
  return days.map((d) => entry(local(y, m, d), ml))
}

export function settings(patch: Partial<Settings> = {}): Settings {
  return { ...defaultSettings(new Date('2026-01-01T00:00:00Z')), ...patch }
}
