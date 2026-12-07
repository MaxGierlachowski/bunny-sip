/**
 * Day bucketing in the device's local time with a custom day start ("04:00": a drink at 01:30 counts for yesterday).
 * Day keys are calendar dates "YYYY-MM-DD". Key arithmetic runs in UTC so it never sees DST,
 * only the conversion between a key and real instants uses local time.
 */

const DAY_MS = 86_400_000

/** Minutes after midnight of "HH:mm". */
export function parseTime(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + (m || 0)
}

/** "YYYY-MM-DD" of the local calendar date. */
export function calendarKey(date: Date): string {
  return formatKey(date.getFullYear(), date.getMonth() + 1, date.getDate())
}

/** Local instant of "HH:mm" on the calendar date of key. Times skipped by DST move forward by the gap. */
export function atLocalTime(key: string, time: string): Date {
  const [y, m, d] = splitKey(key)
  const minutes = parseTime(time)
  return new Date(y, m - 1, d, Math.floor(minutes / 60), minutes % 60)
}

/** The day a moment belongs to, with days starting at dayStart. */
export function dayKey(date: Date, dayStart: string): string {
  const key = calendarKey(date)
  return date < atLocalTime(key, dayStart) ? addDays(key, -1) : key
}

/** Real time span of a day: start inclusive, end exclusive. Ranges of consecutive days touch. */
export function dayRange(key: string, dayStart: string): { start: Date; end: Date } {
  return { start: atLocalTime(key, dayStart), end: atLocalTime(addDays(key, 1), dayStart) }
}

/**
 * Instant of a clock time (wake, sleep) within a day. Times before dayStart belong to
 * the night after, so sleep "01:00" with day start "04:00" is the next calendar date.
 */
export function dayTime(key: string, time: string, dayStart: string): Date {
  return atLocalTime(parseTime(time) < parseTime(dayStart) ? addDays(key, 1) : key, time)
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = splitKey(key)
  return utcKey(new Date(Date.UTC(y, m - 1, d + n)))
}

/** Whole days from a to b (positive when b is later). */
export function daysBetween(a: string, b: string): number {
  return Math.round((keyTime(b) - keyTime(a)) / DAY_MS)
}

/** Every key from a to b inclusive, empty when b is before a. */
export function keysBetween(a: string, b: string): string[] {
  const n = daysBetween(a, b)
  return Array.from({ length: Math.max(0, n + 1) }, (_, i) => addDays(a, i))
}

/** Day of the week, 0 = Monday ... 6 = Sunday. */
export function weekday(key: string): number {
  return (new Date(keyTime(key)).getUTCDay() + 6) % 7
}

/** The seven keys of the Monday based week containing key. */
export function weekKeys(key: string): string[] {
  const monday = addDays(key, -weekday(key))
  return keysBetween(monday, addDays(monday, 6))
}

/** Every key of the month containing key. */
export function monthKeys(key: string): string[] {
  const [y, m] = splitKey(key)
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return keysBetween(formatKey(y, m, 1), formatKey(y, m, days))
}

function splitKey(key: string): [number, number, number] {
  const [y, m, d] = key.split('-').map(Number)
  return [y, m, d]
}

function keyTime(key: string): number {
  const [y, m, d] = splitKey(key)
  return Date.UTC(y, m - 1, d)
}

function utcKey(date: Date): string {
  return formatKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

function formatKey(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}
