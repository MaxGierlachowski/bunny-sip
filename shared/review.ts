/**
 * When to show the store's own rating dialog (Google Play In-App Review, Apple SKStoreReviewController). No question
 * before it and no own rating UI (store rules). Only after a success, never in the first days, at most once a session,
 * once in 30 days and three times a year (Apple shows it at most three times a year anyway).
 */
export const REVIEW_RULES = { minActiveDays: 3, minEntries: 5, gapDays: 30, perYear: 3 }

const DAY = 24 * 3600_000

export type ReviewHistory = {
  /** Times the dialog was requested, ms since epoch. */
  asks: number[]
  /** Distinct days with at least one drink. */
  activeDays: number
  /** Drinks logged in total. */
  entries: number
  /** Already asked since the app started. */
  askedThisSession: boolean
}

export function shouldAskForReview({ asks, activeDays, entries, askedThisSession }: ReviewHistory, now: number) {
  const { minActiveDays, minEntries, gapDays, perYear } = REVIEW_RULES
  if (askedThisSession || activeDays < minActiveDays || entries < minEntries) return false
  const last = Math.max(0, ...asks)
  if (now - last < gapDays * DAY) return false
  return asks.filter((at) => now - at < 365 * DAY).length < perYear
}
