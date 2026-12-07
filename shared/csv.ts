/** CSV export of the drink log. */
import type { DrinkEntry } from './types.ts'
import { drinkInfo, effectiveMl } from './drinks.ts'
import { dayKey } from './day.ts'
import { activeEntries } from './stats.ts'

const HEADER = ['day', 'local_time', 'logged_at', 'drink', 'amount_ml', 'hydration_factor', 'effective_ml', 'id']

/** One row per active entry, oldest first, with the day it counts for and the local clock time. */
export function entriesToCsv(entries: DrinkEntry[], dayStart: string): string {
  const rows = activeEntries(entries)
    .sort((a, b) => Date.parse(a.loggedAt) - Date.parse(b.loggedAt))
    .map((e) => {
      const at = new Date(e.loggedAt)
      const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
      return [dayKey(at, dayStart), time, e.loggedAt, e.drink, e.amountMl, drinkInfo(e.drink).factor, effectiveMl(e), e.id]
    })
  return [HEADER, ...rows].map((row) => row.map(csvField).join(',')).join('\n') + '\n'
}

/** Quotes a field when it holds a comma, quote or line break. */
function csvField(value: string | number): string {
  const s = String(value)
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}
