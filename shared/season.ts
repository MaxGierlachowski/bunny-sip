/** Seasonal looks. Christmas runs from 1 December to 6 January (Epiphany). */
import type { Settings } from './types.ts'

export function isChristmas(dayKey: string): boolean {
  const [, month, day] = dayKey.split('-').map(Number)
  return month === 12 || (month === 1 && day <= 6)
}

/** Whether the Christmas look shows: in season and not turned off in the settings. */
export function christmasLook(settings: Pick<Settings, 'christmasLook'>, dayKey: string): boolean {
  return isChristmas(dayKey) && settings.christmasLook !== false
}

/** Days until 24 December, 0 on the day itself, null after it. */
export function daysToChristmasEve(dayKey: string): number | null {
  const [year, month, day] = dayKey.split('-').map(Number)
  if (month !== 12 || day > 24) return null
  return Math.round((Date.UTC(year, 11, 24) - Date.UTC(year, 11, day)) / 86_400_000)
}
