/**
 * Purchases kept by the server: Plus status, bought coins and boxes from RevenueCat webhooks, the monthly Plus coins
 * and the mystery box roll. The app reads all of it as StoreState (GET /api/store and every sync answer).
 */
import { createHash, timingSafeEqual } from 'node:crypto'
import type { Hono, MiddlewareHandler } from 'hono'
import * as z from 'zod'
import { challengeReward, monthOf } from '../../shared/challenges.ts'
import { addDays, weekday } from '../../shared/day.ts'
import { PLUS_ENTITLEMENT, PLUS_MONTHLY_COINS, PRODUCTS, closedBoxes, packCoins, rollBox, type ProductId } from '../../shared/shop.ts'
import type { BoxResult, PlusStatus, Settings, StoreState } from '../../shared/types.ts'
import { trackPurchase, type AnalyticsOptions } from './analytics.ts'
import type { Env } from './app.ts'
import { transaction, type Db } from './db.ts'
import { Limiter, tooMany } from '@mxgi/app-kit/server'

export type StoreOptions = {
  /** REVENUECAT_WEBHOOK_SECRET: the Authorization value set for the webhook in RevenueCat. Without it the webhook answers 503. */
  webhookSecret?: string
  /**
   * REVENUECAT_API_KEY: secret API key. When set, Plus status is refreshed from RevenueCat's REST API after each webhook and on
   * GET /api/store (at most every 10 minutes per user), which also catches a guest purchase aliased to an account later.
   */
  apiKey?: string
  fetch?: typeof fetch
  /** OpenPanel, purchases are not tracked without it. */
  analytics?: AnalyticsOptions
  /** Box rolls, Math.random when missing. */
  random?: () => number
}

const REST_URL = 'https://api.revenuecat.com/v1/subscribers/'
const REFRESH_EVERY = 10 * 60_000
/** Bonus boxes stay openable this many weeks. */
const BONUS_WEEKS = 8
/** Events that change Plus status; CANCELLATION keeps Plus until expiry, BILLING_ISSUE until the grace period ends. */
const SUBSCRIPTION_EVENTS = new Set([
  'INITIAL_PURCHASE',
  'RENEWAL',
  'PRODUCT_CHANGE',
  'UNCANCELLATION',
  'SUBSCRIPTION_EXTENDED',
  'REFUND_REVERSED',
  'CANCELLATION',
  'BILLING_ISSUE',
  'EXPIRATION',
])

const appUserIds = z.array(z.string().max(200)).max(100).nullish()
const eventSchema = z.object({
  id: z.string().min(1).max(200),
  type: z.string().min(1).max(60),
  event_timestamp_ms: z.number().nullish(),
  app_user_id: z.string().max(200).nullish(),
  original_app_user_id: z.string().max(200).nullish(),
  aliases: appUserIds,
  transferred_from: appUserIds,
  transferred_to: appUserIds,
  product_id: z.string().max(200).nullish(),
  entitlement_ids: z.array(z.string()).nullish(),
  period_type: z.string().nullish(),
  transaction_id: z.string().max(200).nullish(),
  environment: z.string().nullish(),
  expiration_at_ms: z.number().nullish(),
  grace_period_expiration_at_ms: z.number().nullish(),
  // Only for analytics: an unexpected value must never refuse a purchase.
  price: z.number().nullish().catch(null),
  store: z.string().nullish().catch(null),
  country_code: z.string().nullish().catch(null),
  cancel_reason: z.string().nullish().catch(null),
  expiration_reason: z.string().nullish().catch(null),
  is_trial_conversion: z.boolean().nullish().catch(null),
  subscriber_attributes: z.object({ analytics_id: z.object({ value: z.string().max(64) }).nullish() }).nullish().catch(null),
})
export type StoreEvent = z.infer<typeof eventSchema>
const webhookSchema = z.object({ event: eventSchema })

function parseEvent(raw: string): StoreEvent | null {
  try {
    const parsed = webhookSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data.event : null
  } catch {
    return null
  }
}
const boxSchema = z.object({ source: z.string().min(1).max(80), owned: z.array(z.string().max(40)).max(500) })

const iso = (ms: number | null | undefined) => (ms == null ? null : new Date(ms).toISOString())
const productOf = (id: string | null | undefined) => (id && Object.hasOwn(PRODUCTS, id) ? PRODUCTS[id as ProductId] : undefined)
/** Plan from a product id: "plus:yearly" (Play), "plus_yearly" (App Store). */
export const planOf = (product: string): PlusStatus['plan'] => (/year|annual/i.test(product) ? 'yearly' : /month/i.test(product) ? 'monthly' : null)
const isPlus = (e: StoreEvent) => !!e.entitlement_ids?.includes(PLUS_ENTITLEMENT) || !!e.product_id?.startsWith('plus')

/** The first of `ids` that is one of our accounts; anonymous RevenueCat ids are not. */
function knownUser(db: Db, ids: (string | null | undefined)[]): string | null {
  const exists = db.prepare('SELECT 1 FROM "user" WHERE id = ?')
  return ids.find((id): id is string => !!id && !!exists.get(id)) ?? null
}

const eventUser = (db: Db, e: StoreEvent) =>
  e.type === 'TRANSFER' ? knownUser(db, e.transferred_to ?? []) : knownUser(db, [e.app_user_id, e.original_app_user_id, ...(e.aliases ?? [])])

export function plusStatus(db: Db, userId: string, now = new Date()): PlusStatus {
  const row = db.prepare('SELECT active, until, plan, trial FROM plus_status WHERE user_id = ?').get(userId) as
    | { active: number; until: string | null; plan: PlusStatus['plan']; trial: number }
    | undefined
  if (!row) return { active: false, until: null, plan: null, trial: false }
  return { active: !!row.active && (!row.until || row.until > now.toISOString()), until: row.until, plan: row.plan, trial: !!row.trial }
}

/** Stores a Plus status unless a newer one (by event time `updated`, ms) is already there. */
function savePlus(db: Db, userId: string, plus: PlusStatus, updated: number) {
  db.prepare(`
    INSERT INTO plus_status (user_id, active, until, plan, trial, updated) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (user_id) DO UPDATE SET
      active = excluded.active, until = excluded.until, plan = excluded.plan, trial = excluded.trial, updated = excluded.updated
    WHERE excluded.updated >= plus_status.updated`).run(userId, plus.active ? 1 : 0, plus.until, plus.plan, plus.trial ? 1 : 0, updated)
}

/** 150 coins once per calendar month (UTC) while Plus is active. */
function grantPlusCoins(db: Db, userId: string, now: Date) {
  if (!plusStatus(db, userId, now).active) return
  db.prepare('INSERT OR IGNORE INTO plus_coins (user_id, month, coins) VALUES (?, ?, ?)')
    .run(userId, now.toISOString().slice(0, 7), PLUS_MONTHLY_COINS)
}

/** The user's StoreState. Grants this month's Plus coins first, so every read (sync, GET /api/store, webhooks) pays them out. */
export function storeState(db: Db, userId: string, now = new Date()): StoreState {
  grantPlusCoins(db, userId, now)
  const bought = db
    .prepare('SELECT coalesce(sum(coins), 0) AS coins, coalesce(sum(boxes), 0) AS boxes FROM store_purchases WHERE user_id = ? AND refunded = 0')
    .get(userId) as { coins: number; boxes: number }
  const { monthly } = db
    .prepare('SELECT coalesce(sum(coins), 0) AS monthly FROM plus_coins WHERE user_id = ?')
    .get(userId) as { monthly: number }
  const opens = db
    .prepare('SELECT source, item, coins FROM box_opens WHERE user_id = ? ORDER BY opened_at, source')
    .all(userId) as { source: string; item: string | null; coins: number }[]
  return {
    plus: plusStatus(db, userId, now),
    coins: bought.coins + monthly + opens.reduce((sum, o) => sum + o.coins, 0),
    boxesBought: bought.boxes,
    opened: opens.map((o) => o.source),
    items: opens.flatMap((o) => (o.item ? [o.item] : [])),
  }
}

/** Applies one new event of a known user. */
function applyEvent(db: Db, e: StoreEvent, userId: string) {
  const updated = e.event_timestamp_ms ?? Date.now()
  const product = productOf(e.product_id)
  if (e.type === 'NON_RENEWING_PURCHASE' && product) {
    const coins = product.kind === 'coins' ? packCoins(product.amount, plusStatus(db, userId).active) : 0
    const boxes = product.kind === 'boxes' ? product.amount : 0
    const sandbox = e.environment === 'SANDBOX' ? 1 : 0
    db.prepare(`
      INSERT OR IGNORE INTO store_purchases (transaction_id, user_id, product, coins, boxes, sandbox, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).run(e.transaction_id ?? e.id, userId, e.product_id!, coins, boxes, sandbox, new Date().toISOString())
  } else if (e.type === 'CANCELLATION' && product) {
    // A refunded coin pack or box pack.
    db.prepare('UPDATE store_purchases SET refunded = 1 WHERE transaction_id = ? AND user_id = ?').run(e.transaction_id ?? '', userId)
  } else if (e.type === 'TRANSFER') {
    // From an anonymous id we know nothing to move: the REST refresh after the webhook sets the destination's status.
    const from = knownUser(db, e.transferred_from ?? [])
    if (!from || from === userId || !db.prepare('SELECT 1 FROM plus_status WHERE user_id = ?').get(from)) return
    const plus = plusStatus(db, from)
    savePlus(db, userId, plus, updated)
    savePlus(db, from, { ...plus, active: false }, updated)
  } else if (SUBSCRIPTION_EVENTS.has(e.type) && isPlus(e)) {
    const until = e.type === 'BILLING_ISSUE' ? (e.grace_period_expiration_at_ms ?? e.expiration_at_ms) : e.expiration_at_ms
    const plus = { active: e.type !== 'EXPIRATION', until: iso(until), plan: planOf(e.product_id ?? ''), trial: e.period_type === 'TRIAL' }
    savePlus(db, userId, plus, updated)
  }
}

type Entitlement = {
  expires_date?: string | null
  grace_period_expires_date?: string | null
  product_identifier?: string
  product_plan_identifier?: string
}
type Subscriber = { subscriber?: { entitlements?: Record<string, Entitlement>; subscriptions?: Record<string, { period_type?: string }> } }

/** Replaces the stored Plus status with RevenueCat's (GET /v1/subscribers/{id}). Failures are logged and keep the event's status. */
async function refreshPlus(db: Db, userId: string, options: StoreOptions) {
  try {
    const res = await (options.fetch ?? fetch)(REST_URL + encodeURIComponent(userId), {
      headers: { authorization: `Bearer ${options.apiKey}` },
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`RevenueCat answered ${res.status}`)
    const { subscriber } = (await res.json()) as Subscriber
    const plus = subscriber?.entitlements?.[PLUS_ENTITLEMENT]
    const until = plus?.grace_period_expires_date ?? plus?.expires_date
    const product = plus?.product_identifier ?? ''
    savePlus(
      db,
      userId,
      {
        active: !!plus,
        until: until ? new Date(until).toISOString() : null,
        plan: planOf(`${product}:${plus?.product_plan_identifier ?? ''}`),
        trial: subscriber?.subscriptions?.[product]?.period_type === 'trial',
      },
      Date.now(),
    )
  } catch (error) {
    console.error('RevenueCat refresh failed', error)
  }
}

const digest = (value: string) => createHash('sha256').update(value).digest()
/** Constant time check; "Bearer <secret>" and "<secret>" both count, however the value was entered in RevenueCat. */
const authorized = (header: string | undefined, secret: string) =>
  timingSafeEqual(digest((header ?? '').replace(/^Bearer\s+/i, '')), digest(secret.replace(/^Bearer\s+/i, '')))

/** Item ids the server knows a user owns: bought in the shop, won in boxes and challenges. */
function ownedItems(settings: Partial<Settings>, store: StoreState) {
  const challengeItems = (settings.challenges ?? []).flatMap((key) => {
    const reward = challengeReward(key)
    return reward?.kind === 'item' ? [reward.id] : []
  })
  return [...(settings.wardrobe ?? []), ...store.items, ...challengeItems]
}

/**
 * Bonus boxes of the last BONUS_WEEKS weeks and challenge boxes of this or last month. "Now" is UTC, so a day of slack
 * covers users ahead of UTC.
 */
function recentSource(source: string, now: Date) {
  const today = now.toISOString().slice(0, 10)
  const key = source.slice(source.indexOf(':') + 1)
  if (source.startsWith('bonus:')) return key <= addDays(today, 1) && key >= addDays(today, -weekday(today) - 7 * BONUS_WEEKS)
  if (!source.startsWith('challenge:')) return true
  const months = [monthOf(addDays(today, 1)), monthOf(today), monthOf(addDays(`${monthOf(today)}-01`, -1))]
  return months.includes(monthOf(key))
}

function syncedSettings(db: Db, userId: string): Partial<Settings> {
  const row = db.prepare('SELECT json FROM settings WHERE user_id = ?').get(userId) as { json: string } | undefined
  return row ? (JSON.parse(row.json) as Settings) : {}
}

/** Store routes: the RevenueCat webhook, the store state and opening boxes. `user` signs in, `phone` also refuses watch tokens. */
export function storeRoutes(app: Hono<Env>, db: Db, options: StoreOptions, user: MiddlewareHandler<Env>, phone: MiddlewareHandler<Env>) {
  const boxOpens = new Limiter(60, 3600_000)
  const refreshes = new Limiter(1, REFRESH_EVERY)

  app.post('/api/store/revenuecat', async (c) => {
    if (!options.webhookSecret) return c.json({ error: 'Store webhook not configured' }, 503)
    if (!authorized(c.req.header('authorization'), options.webhookSecret)) return c.json({ error: 'Unauthorized' }, 401)
    const raw = await c.req.text()
    const e = parseEvent(raw)
    if (!e) return c.json({ error: 'Invalid event' }, 400)
    const userId = eventUser(db, e)
    const isNew = transaction(db, () => {
      const { changes } = db
        .prepare('INSERT OR IGNORE INTO store_events (id, type, user_id, json, received_at) VALUES (?, ?, ?, ?, ?)')
        .run(e.id, e.type, userId, raw, new Date().toISOString())
      if (changes && userId) {
        applyEvent(db, e, userId)
        grantPlusCoins(db, userId, new Date())
      }
      return changes > 0
    })
    if (isNew && userId && options.apiKey) {
      const from = e.type === 'TRANSFER' ? knownUser(db, e.transferred_from ?? []) : null
      for (const id of new Set([userId, from])) if (id) await refreshPlus(db, id, options)
    }
    if (isNew && options.analytics) void trackPurchase(e, isPlus(e), options.analytics)
    return c.json({ ok: true })
  })

  app.get('/api/store', user, async (c) => {
    const me = c.get('userId')
    if (options.apiKey && !refreshes.retryAfter(me)) {
      refreshes.hit(me)
      await refreshPlus(db, me, options)
    }
    return c.json(storeState(db, me))
  })

  app.post('/api/shop/box', phone, async (c) => {
    const me = c.get('userId')
    const wait = boxOpens.retryAfter(me)
    if (wait) return tooMany(c, wait)
    boxOpens.hit(me)
    const body = boxSchema.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'Invalid request', code: 'INVALID_REQUEST' }, 400)
    const { source, owned } = body.data
    const result = transaction(db, (): BoxResult | 'none' | 'plus' => {
      const settings = syncedSettings(db, me)
      const store = storeState(db, me)
      if (!recentSource(source, new Date()) || !closedBoxes(settings, store).includes(source)) return 'none'
      if (!source.startsWith('bought:') && !store.plus.active) return 'plus'
      const roll = rollBox([...owned, ...ownedItems(settings, store)], store.plus.active, options.random)
      db.prepare('INSERT INTO box_opens (user_id, source, item, rarity, coins, opened_at) VALUES (?, ?, ?, ?, ?, ?)')
        .run(me, source, roll.item, roll.rarity, roll.coins, new Date().toISOString())
      return { source, ...roll, store: storeState(db, me) }
    })
    if (result === 'none') return c.json({ error: 'No closed box with this source', code: 'NO_BOX' }, 409)
    if (result === 'plus') return c.json({ error: 'Plus is needed for this box', code: 'PLUS_REQUIRED' }, 403)
    return c.json(result)
  })
}
