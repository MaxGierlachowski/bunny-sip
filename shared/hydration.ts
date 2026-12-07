/** Pure hydration math shared by the app, the watch bridge and the server. Volumes are in millilitres. */

export type Intake = { amountMl: number; hydrationFactor?: number }

/** Effective water of the given intakes: a coffee counts less than a glass of water. */
export function effectiveMl(intakes: Intake[]) {
  return Math.round(intakes.reduce((sum, i) => sum + i.amountMl * (i.hydrationFactor ?? 1), 0))
}

/** Share of the goal reached, clamped to 0..1. */
export function progress(drankMl: number, goalMl: number) {
  if (goalMl <= 0) return 0
  return Math.min(1, Math.max(0, drankMl / goalMl))
}
