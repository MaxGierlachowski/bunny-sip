import { randomUUID } from 'node:crypto'
import type { Context, Hono, MiddlewareHandler } from 'hono'
import * as z from 'zod'
import {
  MAX_GIFT,
  type FriendRelation,
  type FriendSearchResponse,
  type FriendStatus,
  type FriendsResponse,
  type Gift,
  type GiftTotals,
  type Lang,
  type PublicProfile,
  type PushKind,
} from '../../shared/types.ts'
import type { Env } from './app.ts'
import { transaction, type Db } from './db.ts'
import { background, pushBody, type PushSender } from './push.ts'
import { Limiter, tooMany } from '@mxgi/app-kit/server'
import { storeState } from './store.ts'
import type { SyncActivity } from './sync.ts'

/** Friends plus open requests (both directions) one account may have. */
export const MAX_FRIENDS = 200
/** Push tokens kept per account (one per device); the oldest go first. */
const MAX_TOKENS = 10
const HOUR = 3600_000

export function giftTotals(db: Db, userId: string): GiftTotals {
  const row = db
    .prepare(`SELECT coalesce((SELECT sum(amount) FROM gifts WHERE to_id = ?1), 0) AS received,
                     coalesce((SELECT sum(amount) FROM gifts WHERE from_id = ?1), 0) AS sent`)
    .get(userId) as GiftTotals
  return { received: row.received, sent: row.sent }
}

function friendStatus(db: Db, userId: string): FriendStatus | null {
  const row = db.prepare('SELECT json FROM friend_status WHERE user_id = ?').get(userId) as { json: string } | undefined
  return row ? (JSON.parse(row.json) as FriendStatus) : null
}

/** Coins a user can give: own coins (from the phone), coins kept by the store, plus gifts received minus gifts sent. */
function balance(db: Db, userId: string, status = friendStatus(db, userId)) {
  const { received, sent } = giftTotals(db, userId)
  return (status?.coins ?? 0) + storeState(db, userId).coins + received - sent
}

/** Account name and bunny of a user, never the e-mail address. */
function profile(db: Db, userId: string): PublicProfile | null {
  const row = db
    .prepare(`
      SELECT u.id, u.name, json_extract(s.json, '$.bunnyName') AS bunnyName,
             json_extract(s.json, '$.fur') AS fur, json_extract(s.json, '$.outfit') AS outfit, json_extract(s.json, '$.buddy') AS buddy
      FROM "user" u LEFT JOIN settings s ON s.user_id = u.id WHERE u.id = ?`)
    .get(userId) as PublicProfile | undefined
  if (!row) return null
  const buddy = row.buddy && storeState(db, userId).plus.active ? row.buddy : null
  return { id: row.id, name: row.name, bunnyName: row.bunnyName ?? '', fur: row.fur ?? null, outfit: row.outfit ?? null, buddy }
}

function relation(db: Db, userId: string, otherId: string): FriendRelation {
  if (userId === otherId) return 'self'
  if (db.prepare('SELECT 1 FROM friends WHERE user_id = ? AND friend_id = ?').get(userId, otherId)) return 'friends'
  const request = db
    .prepare('SELECT from_id FROM friend_requests WHERE (from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)')
    .get(userId, otherId) as { from_id: string } | undefined
  if (!request) return 'none'
  return request.from_id === userId ? 'outgoing' : 'incoming'
}

/** Friends plus open requests in both directions. */
function connections(db: Db, userId: string) {
  const row = db
    .prepare('SELECT (SELECT count(*) FROM friends WHERE user_id = ?1) + (SELECT count(*) FROM friend_requests WHERE from_id = ?1 OR to_id = ?1) AS n')
    .get(userId) as { n: number }
  return row.n
}

function befriend(db: Db, userId: string, otherId: string) {
  transaction(db, () => {
    db.prepare('DELETE FROM friend_requests WHERE (from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)').run(userId, otherId)
    const insert = db.prepare('INSERT OR IGNORE INTO friends (user_id, friend_id, created_at) VALUES (?, ?, ?)')
    const now = new Date().toISOString()
    insert.run(userId, otherId, now)
    insert.run(otherId, userId, now)
  })
}

function friendsResponse(db: Db, userId: string): FriendsResponse {
  const ids = (sql: string) => db.prepare(sql).all(userId) as { id: string; createdAt: string }[]
  const requests = (sql: string) =>
    ids(sql).flatMap(({ id, createdAt }) => {
      const user = profile(db, id)
      return user ? [{ ...user, createdAt }] : []
    })
  const friends = ids('SELECT friend_id AS id, created_at AS createdAt FROM friends WHERE user_id = ? ORDER BY created_at').flatMap(({ id }) => {
    const user = profile(db, id)
    const status = friendStatus(db, id)
    return user ? [{ ...user, status, balance: balance(db, id, status) }] : []
  })
  return {
    me: userId,
    friends,
    incoming: requests('SELECT from_id AS id, created_at AS createdAt FROM friend_requests WHERE to_id = ? ORDER BY created_at DESC'),
    outgoing: requests('SELECT to_id AS id, created_at AS createdAt FROM friend_requests WHERE from_id = ? ORDER BY created_at DESC'),
    gifts: db
      .prepare(`SELECT id, from_id AS fromId, to_id AS toId, amount, created_at AS createdAt FROM gifts
                WHERE from_id = ?1 OR to_id = ?1 ORDER BY created_at DESC, rowid DESC LIMIT 20`)
      .all(userId)
      .map((row) => ({ ...row }) as Gift),
  }
}

/** When `kind` last went from one user to the other (ms), null if never (or not for this key). */
function lastPush(db: Db, fromId: string, toId: string, kind: PushKind, key = '') {
  const { at } = db
    .prepare('SELECT max(sent_at) AS at FROM push_log WHERE from_id = ? AND to_id = ? AND kind = ? AND key = ?')
    .get(fromId, toId, kind, key) as { at: string | null }
  return at ? Date.parse(at) : null
}

function logPush(db: Db, fromId: string, toId: string, kind: PushKind, key = '') {
  db.prepare('INSERT INTO push_log (from_id, to_id, kind, key, sent_at) VALUES (?, ?, ?, ?, ?)').run(fromId, toId, kind, key, new Date().toISOString())
}

/** Sends a push to every device of `toId` in the background; tokens FCM no longer knows are dropped. */
function notify(db: Db, push: PushSender, toId: string, fromId: string, kind: PushKind, n = 0) {
  const tokens = db.prepare('SELECT token, lang FROM push_tokens WHERE user_id = ?').all(toId) as { token: string; lang: Lang }[]
  if (tokens.length === 0) return
  const sender = profile(db, fromId)
  const title = sender?.name || sender?.bunnyName || 'Bunny Sip'
  for (const { token, lang } of tokens) {
    const message = { title, body: pushBody(kind, lang, n), data: { kind, friendId: fromId } }
    background(
      push.send(token, message).then((result) => {
        if (result === 'gone') db.prepare('DELETE FROM push_tokens WHERE token = ?').run(token)
      }),
    )
  }
}

/**
 * Friend pushes after a sync, for friends who did not turn friendAlerts off:
 * a fresh drink at most once per friend every two hours, the daily goal once per day.
 */
export function announceActivity(db: Db, push: PushSender, userId: string, { drinkMl, goalDay }: SyncActivity) {
  if (drinkMl === null && goalDay === null) return
  const listeners = db
    .prepare(`SELECT f.friend_id AS id FROM friends f LEFT JOIN settings s ON s.user_id = f.friend_id
              WHERE f.user_id = ? AND coalesce(json_extract(s.json, '$.friendAlerts'), 1)`)
    .all(userId) as { id: string }[]
  for (const { id } of listeners) {
    if (drinkMl !== null && Date.now() - (lastPush(db, userId, id, 'drink') ?? 0) >= 2 * HOUR) {
      logPush(db, userId, id, 'drink')
      notify(db, push, id, userId, 'drink', drinkMl)
    }
    if (goalDay !== null && lastPush(db, userId, id, 'goal', goalDay) === null) {
      logPush(db, userId, id, 'goal', goalDay)
      notify(db, push, id, userId, 'goal')
    }
  }
}

const pushToken = z.string().min(1).max(4096)
const searchSchema = z.object({ email: z.string().trim().toLowerCase().min(1).max(320) })
const requestSchema = z.object({ userId: z.string().min(1).max(64) })
const giftSchema = z.object({ amount: z.number().int().min(1).max(MAX_GIFT) })
const tokenSchema = z.object({ token: pushToken, platform: z.enum(['android', 'ios']), lang: z.enum(['de', 'en']) })

async function parse<T>(c: Context, schema: z.ZodType<T>) {
  const result = schema.safeParse(await c.req.json().catch(() => undefined))
  return result.success ? result.data : null
}

const invalid = (c: Context) => c.json({ error: 'Invalid request', code: 'INVALID_REQUEST' }, 400)
const unknownUser = (c: Context) => c.json({ error: 'Unknown user', code: 'NOT_FOUND' }, 404)

/** Friends and push token routes. `guard` signs the user in and refuses watch tokens. */
export function friendRoutes(app: Hono<Env>, db: Db, push: PushSender, guard: MiddlewareHandler<Env>) {
  const searches = new Limiter(20, HOUR)

  /** A 404 or 403 response unless `otherId` is a friend of `me`. */
  const refuseStranger = (c: Context, me: string, otherId: string) => {
    if (!profile(db, otherId)) return unknownUser(c)
    if (relation(db, me, otherId) !== 'friends') return c.json({ error: 'Not friends', code: 'NOT_FRIENDS' }, 403)
    return null
  }

  const accept = (c: Context, me: string, otherId: string) => {
    befriend(db, me, otherId)
    notify(db, push, otherId, me, 'accepted')
    return c.json({ relation: 'friends' satisfies FriendRelation })
  }

  app.get('/api/friends', guard, (c) => c.json(friendsResponse(db, c.get('userId'))))

  app.post('/api/friends/search', guard, async (c) => {
    const me = c.get('userId')
    const wait = searches.retryAfter(me)
    if (wait) return tooMany(c, wait)
    searches.hit(me)
    const body = await parse(c, searchSchema)
    if (!body) return invalid(c)
    // Better Auth stores addresses in lower case.
    const row = db.prepare('SELECT id FROM "user" WHERE email = ?').get(body.email) as { id: string } | undefined
    const user = row ? profile(db, row.id) : null
    return c.json({ user, relation: user ? relation(db, me, user.id) : 'none' } satisfies FriendSearchResponse)
  })

  app.post('/api/friends/requests', guard, async (c) => {
    const me = c.get('userId')
    const body = await parse(c, requestSchema)
    if (!body) return invalid(c)
    const otherId = body.userId
    if (otherId === me) return c.json({ error: 'You cannot befriend yourself', code: 'SELF' }, 400)
    if (!profile(db, otherId)) return unknownUser(c)
    const current = relation(db, me, otherId)
    if (current === 'incoming') return accept(c, me, otherId)
    if (current !== 'none') return c.json({ relation: current })
    if (connections(db, me) >= MAX_FRIENDS || connections(db, otherId) >= MAX_FRIENDS) {
      return c.json({ error: 'Too many friends and requests', code: 'FRIEND_LIMIT' }, 400)
    }
    db.prepare('INSERT INTO friend_requests (from_id, to_id, created_at) VALUES (?, ?, ?)').run(me, otherId, new Date().toISOString())
    // Asking, cancelling and asking again rings at most once an hour.
    if (Date.now() - (lastPush(db, me, otherId, 'request') ?? 0) >= HOUR) {
      logPush(db, me, otherId, 'request')
      notify(db, push, otherId, me, 'request')
    }
    return c.json({ relation: 'outgoing' satisfies FriendRelation })
  })

  app.post('/api/friends/requests/:id/accept', guard, (c) => {
    const me = c.get('userId')
    const otherId = c.req.param('id')
    const current = relation(db, me, otherId)
    if (current === 'friends') return c.json({ relation: current })
    if (current !== 'incoming') return c.json({ error: 'No friend request from this user', code: 'NOT_FOUND' }, 404)
    return accept(c, me, otherId)
  })

  app.post('/api/friends/requests/:id/decline', guard, (c) => {
    const me = c.get('userId')
    const otherId = c.req.param('id')
    db.prepare('DELETE FROM friend_requests WHERE from_id = ? AND to_id = ?').run(otherId, me)
    return c.json({ relation: relation(db, me, otherId) })
  })

  /** Ends a friendship or cancels an outgoing request. */
  app.delete('/api/friends/:id', guard, (c) => {
    const me = c.get('userId')
    const otherId = c.req.param('id')
    db.prepare('DELETE FROM friends WHERE (user_id = ?1 AND friend_id = ?2) OR (user_id = ?2 AND friend_id = ?1)').run(me, otherId)
    db.prepare('DELETE FROM friend_requests WHERE from_id = ? AND to_id = ?').run(me, otherId)
    return c.json({ relation: relation(db, me, otherId) })
  })

  app.post('/api/friends/:id/gift', guard, async (c) => {
    const me = c.get('userId')
    const otherId = c.req.param('id')
    const refused = refuseStranger(c, me, otherId)
    if (refused) return refused
    const body = await parse(c, giftSchema)
    if (!body) return invalid(c)
    if (body.amount > balance(db, me)) return c.json({ error: 'Not enough coins', code: 'INSUFFICIENT_COINS' }, 400)
    db.prepare('INSERT INTO gifts (id, from_id, to_id, amount, created_at) VALUES (?, ?, ?, ?, ?)').run(randomUUID(), me, otherId, body.amount, new Date().toISOString())
    notify(db, push, otherId, me, 'gift', body.amount)
    return c.json({ gifts: giftTotals(db, me) })
  })

  app.post('/api/friends/:id/nudge', guard, (c) => {
    const me = c.get('userId')
    const otherId = c.req.param('id')
    const refused = refuseStranger(c, me, otherId)
    if (refused) return refused
    const wait = Math.ceil(((lastPush(db, me, otherId, 'nudge') ?? 0) + HOUR - Date.now()) / 1000)
    if (wait > 0) return tooMany(c, wait)
    logPush(db, me, otherId, 'nudge')
    notify(db, push, otherId, me, 'nudge')
    return c.json({ ok: true })
  })

  /** Registers this device's token; a token that belonged to another account moves to this one. */
  app.post('/api/push/token', guard, async (c) => {
    const me = c.get('userId')
    const body = await parse(c, tokenSchema)
    if (!body) return invalid(c)
    db.prepare(`
      INSERT INTO push_tokens (token, user_id, platform, lang, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (token) DO UPDATE SET
        user_id = excluded.user_id, platform = excluded.platform, lang = excluded.lang, updated_at = excluded.updated_at`)
      .run(body.token, me, body.platform, body.lang, new Date().toISOString())
    db.prepare(`DELETE FROM push_tokens WHERE user_id = ?1 AND token NOT IN
                (SELECT token FROM push_tokens WHERE user_id = ?1 ORDER BY updated_at DESC, rowid DESC LIMIT ${MAX_TOKENS})`).run(me)
    return c.json({ ok: true })
  })

  app.delete('/api/push/token', guard, async (c) => {
    const body = await parse(c, z.object({ token: pushToken }))
    if (!body) return invalid(c)
    db.prepare('DELETE FROM push_tokens WHERE token = ? AND user_id = ?').run(body.token, c.get('userId'))
    return c.json({ ok: true })
  })
}
