import { drinkInfo, drinkLabel, formatVolume, toDisplay, type Units } from '@shared/index.ts'
import { lang, t } from '@/lib/lang'

/** Locale for dates, times and number grouping. */
export const locale = lang === 'de' ? 'de-DE' : 'en-US'

/** Exact amount: "250 ml", "1.250 ml" or "8 oz" (no rounding to litres). */
export function amountLabel(ml: number, units: Units): string {
  return `${toDisplay(ml, units).toLocaleString(locale)} ${units}`
}

/** Short volume for summaries: "250 ml", "1,3 l", "8 oz". */
export function volumeLabel(ml: number, units: Units): string {
  return formatVolume(ml, units, lang)
}

export function drinkName(id: string): string {
  return drinkLabel(id, lang)
}

/** "10:42" (de) or "10:42 AM" (en). */
export function timeLabel(date: Date | string | number): string {
  return new Date(date).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
}

/** Local date of a "YYYY-MM-DD" day key. */
export function keyDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** "Montag, 7. Dezember". */
export function longDate(date: Date): string {
  return date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })
}

/** "Mo., 7. Dez.". */
export function shortDate(date: Date): string {
  return date.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' })
}

/** "Milch zählt 120 %". */
export function factorLabel(drink: string): string {
  const pct = `${Math.round(drinkInfo(drink).factor * 100)} %`
  return t(`${drinkName(drink)} zählt ${pct}`, `${drinkName(drink)} counts ${pct}`)
}

/** "250 ml Wasser" / "250 ml water". */
export function entryTitle(amountMl: number, drink: string, units: Units): string {
  const name = drinkName(drink)
  return `${amountLabel(amountMl, units)} ${lang === 'de' ? name : name.toLowerCase()}`
}
