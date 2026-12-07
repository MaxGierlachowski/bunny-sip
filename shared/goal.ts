/** Recommended daily goal and first run defaults. */
import type { Cup, Lang, Settings } from './types.ts'

export type Activity = NonNullable<Settings['activity']>

export const MIN_GOAL_ML = 1200
export const MAX_GOAL_ML = 5000
export const DEFAULT_GOAL_ML = 2000

const ML_PER_KG = 33
const ACTIVITY_BONUS_ML: Record<Activity, number> = { low: 0, medium: 350, high: 700 }

/** About 33 ml per kg (2000 ml without a weight) plus an activity bonus, rounded to 50 and clamped to 1200..5000. */
export function recommendGoal({ weightKg, activity }: { weightKg?: number | null; activity?: Activity | null }): number {
  const base = weightKg && weightKg > 0 ? weightKg * ML_PER_KG : DEFAULT_GOAL_ML
  const ml = Math.round((base + ACTIVITY_BONUS_ML[activity ?? 'low']) / 50) * 50
  return Math.min(MAX_GOAL_ML, Math.max(MIN_GOAL_ML, ml))
}

/** Starter favourite cups: glass, mug and bottle. */
export function defaultCups(lang: Lang = 'en'): Cup[] {
  const de = lang === 'de'
  return [
    { id: 'glass', name: de ? 'Glas' : 'Glass', drink: 'water', amountMl: 250 },
    { id: 'mug', name: de ? 'Tasse' : 'Mug', drink: 'tea', amountMl: 300 },
    { id: 'bottle', name: de ? 'Flasche' : 'Bottle', drink: 'water', amountMl: 500 },
  ]
}

/** Complete settings for a new user. */
export function defaultSettings(now: Date, lang: Lang = 'en'): Settings {
  return {
    goalMl: DEFAULT_GOAL_ML,
    units: 'ml',
    dayStart: '04:00',
    wake: '07:00',
    sleep: '23:00',
    reminders: { enabled: false, intervalMin: 90, smart: true },
    bunnyName: 'Hops',
    outfit: null,
    cups: defaultCups(lang),
    weightKg: null,
    updatedAt: now.toISOString(),
  }
}
