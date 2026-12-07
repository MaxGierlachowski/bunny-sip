import { recommendGoal, type Activity, type Settings, type Units } from '@shared/index.ts'

/** What onboarding collects before it is saved in one go. */
export type Draft = {
  bunnyName: string
  units: Units
  weightKg: number | null
  activity: Activity
  /** Set once the user adjusts the goal; until then it follows the recommendation. */
  goalMl: number | null
  wake: string
  sleep: string
}

export function draftFrom(settings: Settings): Draft {
  return {
    bunnyName: settings.bunnyName,
    units: settings.units,
    weightKg: settings.weightKg ?? null,
    activity: settings.activity ?? 'low',
    goalMl: null,
    wake: settings.wake,
    sleep: settings.sleep,
  }
}

export const draftGoal = (d: Draft) => d.goalMl ?? recommendGoal({ weightKg: d.weightKg, activity: d.activity })

/** The settings patch for updateSettings(). */
export function draftSettings(d: Draft): Partial<Settings> {
  const { goalMl: _goal, ...rest } = d
  return { ...rest, bunnyName: d.bunnyName.trim() || 'Hops', goalMl: draftGoal(d) }
}

const pad = (n: number) => String(n).padStart(2, '0')

/** "HH:mm" for minutes since midnight (wraps past 24 h). */
export function minutesToTime(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
}
