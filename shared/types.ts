/**
 * The contract between app, server and watch. Volumes are integer millilitres, timestamps ISO 8601 in UTC.
 * Keep this file free of runtime code except constants, so every package can import it.
 */

export const DRINK_IDS = ['water', 'sparkling', 'tea', 'coffee', 'milk', 'juice', 'soda', 'smoothie', 'soup', 'sports', 'other'] as const
export type DrinkId = (typeof DRINK_IDS)[number]

export type DrinkEntry = {
  /** UUID v7, created on the device that logged the drink. */
  id: string
  drink: DrinkId
  amountMl: number
  /** When the drink was had (can be backfilled). */
  loggedAt: string
  /** Last change, decides conflicts (last write wins). */
  updatedAt: string
  /** Set when deleted. Deleted entries stay as tombstones so the deletion syncs. */
  deletedAt?: string | null
}

export type Units = 'ml' | 'oz'

export type Cup = { id: string; name: string; drink: DrinkId; amountMl: number }

export type ReminderSettings = {
  enabled: boolean
  /** Minutes between reminders. */
  intervalMin: 60 | 90 | 120 | 180
  /** Skip and stop rules (Plan 2.1.6). */
  smart: boolean
}

export type Settings = {
  goalMl: number
  units: Units
  /** Local time "HH:mm" when a new day starts, default "04:00". */
  dayStart: string
  wake: string
  sleep: string
  reminders: ReminderSettings
  bunnyName: string
  /** Worn outfit id, also shown on the watch; null for none. */
  outfit: string | null
  /** Fur colour id, 'snow' when missing; also shown on the watch. */
  fur?: string | null
  /** Ids of shop items bought with coins. */
  wardrobe?: string[]
  /** Animated friend next to the bunny (COMPANION_IDS), none when missing. */
  companion?: string | null
  /** Weather animation on the Today screen (WEATHER_IDS), none when missing. */
  weather?: string | null
  /** Today backdrop (SCENE_IDS), the meadow when missing. */
  scene?: string | null
  /** Favourite cups shown as quick add buttons, in order. */
  cups: Cup[]
  weightKg?: number | null
  activity?: 'low' | 'medium' | 'high'
  updatedAt: string
}

/** POST /api/sync request: changes made locally since the last sync. */
export type SyncRequest = {
  /** Server cursor from the last answer, 0 for the first sync. */
  cursor: number
  entries: DrinkEntry[]
  settings?: Settings | null
}

/** POST /api/sync answer: everything changed on the server since the request cursor, including the pushed rows. */
export type SyncResponse = {
  cursor: number
  entries: DrinkEntry[]
  settings: Settings | null
}

/** UI languages with translated copy in the shared package. */
export type Lang = 'de' | 'en'
