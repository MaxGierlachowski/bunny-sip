import * as z from 'zod'
import { PATH_DAYS } from '../../shared/rewards.ts'
import { COLOR_THEMES, DRINK_IDS, type DrinkEntry, type FriendStatus, type Settings, type SyncResponse } from '../../shared/types.ts'
import { transaction, type Db } from './db.ts'
import { giftTotals } from './friends.ts'
import { storeState } from './store.ts'

/** ISO 8601 with offset, normalised to UTC "YYYY-MM-DDTHH:mm:ss.sssZ" so stored strings compare correctly. */
const isoDate = z.iso.datetime({ offset: true }).transform((value) => new Date(value).toISOString())
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const drink = z.enum(DRINK_IDS)
const id = z.string().min(1).max(64)
const dayKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

const entrySchema = z.object({
  id,
  drink,
  amountMl: z.number().int().positive().max(5000),
  loggedAt: isoDate,
  updatedAt: isoDate,
  deletedAt: isoDate.nullish(),
})

const settingsSchema = z.object({
  goalMl: z.number().int().positive().max(20000),
  units: z.enum(['ml', 'oz']),
  dayStart: time,
  wake: time,
  sleep: time,
  reminders: z.object({
    enabled: z.boolean(),
    intervalMin: z.union([z.literal(60), z.literal(90), z.literal(120), z.literal(180)]),
    smart: z.boolean(),
  }),
  bunnyName: z.string().max(40),
  outfit: z.string().max(40).nullable(),
  fur: z.string().max(40).nullish(),
  wardrobe: z.array(z.string().max(40)).max(100).optional(),
  companion: z.string().max(40).nullish(),
  weather: z.string().max(40).nullish(),
  scene: z.string().max(40).nullish(),
  cups: z.array(z.object({ id, name: z.string().max(40), drink, amountMl: z.number().int().positive().max(5000) })).max(20),
  weightKg: z.number().positive().max(500).nullish(),
  activity: z.enum(['low', 'medium', 'high']).optional(),
  friendAlerts: z.boolean().optional(),
  colorTheme: z.enum(COLOR_THEMES).nullish(),
  christmasLook: z.boolean().optional(),
  buddy: z.string().max(40).nullish(),
  bonus: z.record(dayKey, z.number().min(0).max(1)).optional(),
  challenges: z.array(z.string().max(40)).max(1000).optional(),
  updatedAt: isoDate,
})

const statusSchema = z.object({
  dayKey,
  todayMl: z.number().int().min(0).max(1_000_000),
  goalMl: z.number().int().positive().max(20000),
  weekKey: dayKey,
  weekWalked: z.number().min(0).max(PATH_DAYS),
  streakDays: z.number().int().min(0).max(100_000),
  coins: z.number().int().min(-1_000_000).max(1_000_000),
  updatedAt: isoDate,
})

export const syncRequestSchema = z.object({
  cursor: z.number().int().min(0),
  entries: z.array(entrySchema).max(1000),
  settings: settingsSchema.nullish(),
  status: statusSchema.nullish(),
})

export type ValidSyncRequest = z.infer<typeof syncRequestSchema>

type EntryRow = { id: string; drink: DrinkEntry['drink']; amount_ml: number; logged_at: string; updated_at: string; deleted_at: string | null }

/** Entries (tombstones included) one account may keep. Years of heavy use fit; it bounds disk use per account. */
export const MAX_ENTRIES_PER_USER = 100_000

export class EntryLimitError extends Error {}

/** Drinks logged this long ago or less count as "just drank" for friends. */
const FRESH_DRINK_MS = 3 * 3600_000

/** What a sync did that friends may hear about: the newest fresh drink and the day the goal was just reached. */
export type SyncActivity = { drinkMl: number | null; goalDay: string | null }

/**
 * Stores pushed rows that are newer than the server copy, then returns everything of this user changed since the cursor.
 * Also stores the friend status and reports new activity for friend pushes.
 */
export function sync(db: Db, userId: string, req: ValidSyncRequest): { response: SyncResponse; activity: SyncActivity } {
  return transaction(db, () => {
    const activity: SyncActivity = { drinkMl: null, goalDay: null }
    if (req.entries.length > 0 || req.settings) {
      const { value: version } = db
        .prepare(`
          INSERT INTO user_version (user_id, value) VALUES (?, (SELECT value FROM sync_version WHERE id = 1) + 1)
          ON CONFLICT (user_id) DO UPDATE SET value = value + 1
          RETURNING value`)
        .get(userId) as { value: number }
      const upsertEntry = db.prepare(`
        INSERT INTO entries (user_id, id, drink, amount_ml, logged_at, updated_at, deleted_at, version)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (user_id, id) DO UPDATE SET
          drink = excluded.drink, amount_ml = excluded.amount_ml, logged_at = excluded.logged_at,
          updated_at = excluded.updated_at, deleted_at = excluded.deleted_at, version = excluded.version
        WHERE excluded.updated_at > entries.updated_at`)
      const exists = db.prepare('SELECT 1 FROM entries WHERE user_id = ? AND id = ?')
      const freshSince = new Date(Date.now() - FRESH_DRINK_MS).toISOString()
      let newest: (typeof req.entries)[number] | null = null
      for (const e of req.entries) {
        const fresh = !e.deletedAt && e.loggedAt >= freshSince && (!newest || e.loggedAt > newest.loggedAt)
        if (fresh && !exists.get(userId, e.id)) newest = e
        upsertEntry.run(userId, e.id, e.drink, e.amountMl, e.loggedAt, e.updatedAt, e.deletedAt ?? null, version)
      }
      if (req.entries.length > 0) {
        const { n } = db.prepare('SELECT count(*) AS n FROM entries WHERE user_id = ?').get(userId) as { n: number }
        if (n > MAX_ENTRIES_PER_USER) throw new EntryLimitError('Entry limit reached') // rolls the whole push back
      }
      if (req.settings) {
        db.prepare(`
          INSERT INTO settings (user_id, json, updated_at, version) VALUES (?, ?, ?, ?)
          ON CONFLICT (user_id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at, version = excluded.version
          WHERE excluded.updated_at > settings.updated_at`).run(userId, JSON.stringify(req.settings), req.settings.updatedAt, version)
      }
      activity.drinkMl = newest?.amountMl ?? null
    }
    if (req.status) activity.goalDay = storeStatus(db, userId, req.status)

    const { value: cursor } = db
      .prepare('SELECT coalesce((SELECT value FROM user_version WHERE user_id = ?), (SELECT value FROM sync_version WHERE id = 1)) AS value')
      .get(userId) as { value: number }
    // A cursor from the future means the server database was replaced: send everything again.
    const since = req.cursor > cursor ? 0 : req.cursor
    const rows = db
      .prepare('SELECT id, drink, amount_ml, logged_at, updated_at, deleted_at FROM entries WHERE user_id = ? AND version > ? ORDER BY version, id')
      .all(userId, since) as EntryRow[]
    const settingsRow = db.prepare('SELECT json FROM settings WHERE user_id = ? AND version > ?').get(userId, since) as { json: string } | undefined

    const response: SyncResponse = {
      cursor,
      entries: rows.map((r) => ({
        id: r.id,
        drink: r.drink,
        amountMl: r.amount_ml,
        loggedAt: r.logged_at,
        updatedAt: r.updated_at,
        deletedAt: r.deleted_at,
      })),
      settings: settingsRow ? (JSON.parse(settingsRow.json) as Settings) : null,
      gifts: giftTotals(db, userId),
      store: storeState(db, userId),
    }
    return { response, activity }
  })
}

/** Keeps the newer status. Returns its dayKey when this status just reached the goal (below it or unknown before that day). */
function storeStatus(db: Db, userId: string, status: FriendStatus): string | null {
  const row = db.prepare('SELECT json FROM friend_status WHERE user_id = ?').get(userId) as { json: string } | undefined
  const { changes } = db
    .prepare(`
      INSERT INTO friend_status (user_id, json, updated_at) VALUES (?, ?, ?)
      ON CONFLICT (user_id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at
      WHERE excluded.updated_at > friend_status.updated_at`)
    .run(userId, JSON.stringify(status), status.updatedAt)
  if (!changes || status.todayMl < status.goalMl) return null
  const previous = row && (JSON.parse(row.json) as FriendStatus)
  return previous?.dayKey === status.dayKey && previous.todayMl >= previous.goalMl ? null : status.dayKey
}

/** Removes all data of a user (account deletion): sync rows, store rows, friends, gifts and push data in both directions. */
export function deleteUserData(db: Db, userId: string) {
  transaction(db, () => {
    for (const table of ['entries', 'settings', 'user_version', 'friend_status', 'push_tokens', 'store_events', 'plus_status', 'store_purchases', 'plus_coins', 'box_opens']) {
      db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(userId)
    }
    db.prepare('DELETE FROM friends WHERE user_id = ?1 OR friend_id = ?1').run(userId)
    for (const table of ['friend_requests', 'gifts', 'push_log']) {
      db.prepare(`DELETE FROM ${table} WHERE from_id = ?1 OR to_id = ?1`).run(userId)
    }
  })
}
