import assert from 'node:assert/strict'
import { test } from 'node:test'
import { purgeExpired } from '../src/db.ts'
import { storeState, type StoreOptions } from '../src/store.ts'
import { challengesFor, monthOf } from '../../shared/challenges.ts'
import { addDays, weekday } from '../../shared/day.ts'
import { BOX_COINS, BOX_POOL } from '../../shared/shop.ts'
import type { BoxResult, FriendsResponse, StoreState } from '../../shared/types.ts'
import { del, emptyStore, get, post, settings, signUp, syncAs, testApp, type App } from './helpers.ts'

const SECRET = 'rc-webhook-secret'
const DAY = 24 * 3600_000
/** Event times lie in the past, as they do for real webhooks. */
const T0 = Date.now() - 3600_000
let n = 0

async function setup(store: StoreOptions = {}) {
  const { app, db } = await testApp({ store: { webhookSecret: SECRET, ...store } })
  const { token, body } = await signUp(app)
  return { app, db, token, id: body.user.id }
}

/** A RevenueCat event; later calls get later timestamps. */
function event(appUserId: string, patch: Record<string, unknown> = {}) {
  n++
  return {
    id: `evt-${n}`,
    type: 'INITIAL_PURCHASE',
    event_timestamp_ms: T0 + n * 10,
    app_user_id: appUserId,
    original_app_user_id: appUserId,
    aliases: [appUserId],
    product_id: 'plus:yearly',
    entitlement_ids: ['plus'],
    period_type: 'NORMAL',
    transaction_id: `tx-${n}`,
    environment: 'PRODUCTION',
    store: 'PLAY_STORE',
    expiration_at_ms: T0 + 365 * DAY,
    ...patch,
  }
}

const coins = (appUserId: string, patch: Record<string, unknown> = {}) =>
  event(appUserId, { type: 'NON_RENEWING_PURCHASE', product_id: 'coins_250', entitlement_ids: null, expiration_at_ms: null, ...patch })

function webhook(app: App, body: unknown, authorization: string | null = SECRET) {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (authorization) headers.authorization = authorization
  return app.request('/api/store/revenuecat', { method: 'POST', headers, body: JSON.stringify({ api_version: '1.0', event: body }) })
}

async function send(app: App, body: unknown) {
  const res = await webhook(app, body)
  assert.equal(res.status, 200, await res.clone().text())
}

/** A fake RevenueCat REST API; `state.plus` is the user's `plus` entitlement, none when null. */
function fakeRevenueCat() {
  const calls: { url: string; auth: string | null }[] = []
  const state: { plus: Record<string, unknown> | null } = { plus: null }
  const fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url, auth: new Headers(init?.headers).get('authorization') })
    const entitlements = state.plus ? { plus: state.plus } : {}
    return Response.json({ subscriber: { entitlements, subscriptions: { plus: { period_type: 'trial' } } } })
  }) as typeof globalThis.fetch
  return { calls, state, fetch }
}
const MONTHLY = { expires_date: '2099-01-01T00:00:00Z', grace_period_expires_date: null, product_identifier: 'plus', product_plan_identifier: 'monthly' }
const REFRESHED = { active: true, until: '2099-01-01T00:00:00.000Z', plan: 'monthly', trial: true }

const today = new Date().toISOString().slice(0, 10)
const monday = addDays(today, -weekday(today))
const thisMonth = monthOf(today)
const monthBefore = (month: string) => monthOf(addDays(`${month}-01`, -1))
/** Claim key of the month's challenge that wins a box. */
const boxChallenge = (month: string) => `${month}:${challengesFor(month).find((c) => c.reward.kind === 'box')!.id}`

const getStore = async (app: App, token: string) => (await (await get(app, '/api/store', token)).json()) as StoreState
const openBox = (app: App, token: string, source: string, owned: string[] = []) => post(app, '/api/shop/box', { source, owned }, token)
const count = (db: Awaited<ReturnType<typeof setup>>['db'], table: string, userId: string) =>
  (db.prepare(`SELECT count(*) AS n FROM ${table} WHERE user_id = ?`).get(userId) as { n: number }).n

test('the webhook needs the secret and answers 503 when none is configured', async () => {
  const { app, token, id } = await setup()
  assert.equal((await webhook(app, coins(id), null)).status, 401)
  assert.equal((await webhook(app, coins(id), 'wrong')).status, 401)
  assert.equal((await webhook(app, coins(id), `Bearer ${SECRET}x`)).status, 401)
  assert.deepEqual(await getStore(app, token), emptyStore)
  assert.equal((await webhook(app, coins(id), `Bearer ${SECRET}`)).status, 200)
  assert.equal((await webhook(app, { type: 'TEST' })).status, 400)

  const { app: unconfigured } = await testApp()
  assert.equal((await webhook(unconfigured, coins(id))).status, 503)
})

test('a duplicate event id changes nothing, a coin pack credits once per transaction', async () => {
  const { app, db, token, id } = await setup()
  const first = coins(id, { transaction_id: 'GPA.1' })
  await send(app, first)
  await send(app, first)
  await send(app, { ...coins(id), transaction_id: 'GPA.1' }) // a new event for the same transaction
  assert.equal((await getStore(app, token)).coins, 250)
  assert.equal(count(db, 'store_events', id), 2)

  await send(app, coins(id, { product_id: 'coins_700' }))
  assert.equal((await getStore(app, token)).coins, 950)
})

test('coin packs pay 20 % more while Plus is active, refunds take them back', async () => {
  const { app, token, id } = await setup()
  await send(app, event(id))
  await send(app, coins(id, { product_id: 'coins_1600', transaction_id: 'GPA.2' }))
  const store = await getStore(app, token)
  assert.equal(store.coins, 1920 + 150, 'pack with bonus plus the monthly Plus coins')

  await send(app, event(id, { type: 'CANCELLATION', product_id: 'coins_1600', transaction_id: 'GPA.2', cancel_reason: 'CUSTOMER_SUPPORT' }))
  assert.equal((await getStore(app, token)).coins, 150)
})

test('box packs add bought boxes; sandbox purchases are accepted and flagged', async () => {
  const { app, db, token, id } = await setup()
  await send(app, coins(id, { product_id: 'box_5' }))
  await send(app, coins(id, { product_id: 'box_1', environment: 'SANDBOX', transaction_id: 'sandbox-1' }))
  await send(app, coins(id, { product_id: 'unknown_pack' }))
  const store = await getStore(app, token)
  assert.equal(store.boxesBought, 6)
  assert.equal(store.coins, 0)
  const flags = db.prepare('SELECT transaction_id, sandbox FROM store_purchases WHERE user_id = ? ORDER BY sandbox').all(id) as { sandbox: number }[]
  assert.deepEqual(flags.map((f) => f.sandbox), [0, 1])
})

test('subscription start, renewal, cancellation, billing issue and expiration', async () => {
  const { app, token, id } = await setup()
  const at = (days: number) => new Date(T0 + days * DAY).toISOString()

  await send(app, event(id, { period_type: 'TRIAL', expiration_at_ms: T0 + 7 * DAY }))
  assert.deepEqual((await getStore(app, token)).plus, { active: true, until: at(7), plan: 'yearly', trial: true })

  await send(app, event(id, { type: 'RENEWAL', product_id: 'plus_monthly', expiration_at_ms: T0 + 37 * DAY }))
  assert.deepEqual((await getStore(app, token)).plus, { active: true, until: at(37), plan: 'monthly', trial: false })

  await send(app, event(id, { type: 'CANCELLATION', product_id: 'plus_monthly', cancel_reason: 'UNSUBSCRIBE', expiration_at_ms: T0 + 37 * DAY }))
  assert.deepEqual((await getStore(app, token)).plus, { active: true, until: at(37), plan: 'monthly', trial: false }, 'active until expiry')

  await send(app, event(id, { type: 'CANCELLATION', cancel_reason: 'UNSUBSCRIBE', expiration_at_ms: T0 - DAY }))
  assert.equal((await getStore(app, token)).plus.active, false, 'past the expiry')

  await send(app, event(id, { type: 'UNCANCELLATION', expiration_at_ms: T0 + 30 * DAY }))
  await send(app, event(id, { type: 'BILLING_ISSUE', expiration_at_ms: T0 - DAY, grace_period_expiration_at_ms: T0 + 3 * DAY }))
  assert.deepEqual((await getStore(app, token)).plus, { active: true, until: at(3), plan: 'yearly', trial: false }, 'grace period')

  await send(app, event(id, { type: 'EXPIRATION', expiration_at_ms: T0, expiration_reason: 'BILLING_ERROR' }))
  assert.deepEqual((await getStore(app, token)).plus, { active: false, until: at(0), plan: 'yearly', trial: false })

  const stale = event(id, { type: 'RENEWAL' })
  await send(app, { ...stale, event_timestamp_ms: T0 })
  assert.equal((await getStore(app, token)).plus.active, false, 'an older event does not overwrite a newer one')
})

test('aliases find the account, unknown app user ids are stored and ignored, TRANSFER moves Plus', async () => {
  const { app, db, token, id } = await setup()
  await send(app, event('$RCAnonymousID:abc', { aliases: ['$RCAnonymousID:abc'] }))
  assert.equal((db.prepare('SELECT count(*) AS n FROM store_events WHERE user_id IS NULL').get() as { n: number }).n, 1)
  assert.equal((await getStore(app, token)).plus.active, false)

  await send(app, coins('$RCAnonymousID:abc', { original_app_user_id: '$RCAnonymousID:abc', aliases: ['$RCAnonymousID:abc', id] }))
  assert.equal((await getStore(app, token)).coins, 250)

  await send(app, event(id))
  const other = await signUp(app)
  await send(app, { id: 'transfer-1', type: 'TRANSFER', event_timestamp_ms: T0 + ++n * 10, transferred_from: [id], transferred_to: [other.body.user.id] })
  assert.equal((await getStore(app, token)).plus.active, false)
  assert.equal((await getStore(app, other.token)).plus.active, true)
})

test('monthly Plus coins: 150 once per calendar month while Plus is active', async () => {
  const { app, db, token, id } = await setup()
  assert.equal(storeState(db, id).coins, 0, 'nothing without Plus')
  await send(app, event(id, { expiration_at_ms: Date.parse('2099-01-01') }))
  assert.equal((await getStore(app, token)).coins, 150)
  assert.equal((await getStore(app, token)).coins, 150)
  assert.equal((await syncAs(app, token, { cursor: 0, entries: [] })).store?.coins, 150)
  assert.equal(storeState(db, id, new Date('2098-02-03T00:00:00Z')).coins, 300)
  assert.equal(storeState(db, id, new Date('2098-02-28T23:00:00Z')).coins, 300)
  assert.equal(storeState(db, id, new Date('2099-03-01T00:00:00Z')).coins, 300, 'Plus has ended')
})

test('a bought box opens once per source and never returns an owned item', async () => {
  const random = () => 0 // normal rarity, first item left
  const { app, token, id } = await setup({ random })
  assert.equal((await openBox(app, token, 'bought:1')).status, 409)
  await send(app, coins(id, { product_id: 'box_2' }))

  const owned = BOX_POOL.normal.slice(0, -1)
  const res = await openBox(app, token, 'bought:1', owned)
  assert.equal(res.status, 200)
  const box = (await res.json()) as BoxResult
  assert.deepEqual({ ...box, store: undefined }, { source: 'bought:1', item: BOX_POOL.normal.at(-1), rarity: 'normal', coins: 0, store: undefined })
  assert.deepEqual(box.store, { ...emptyStore, boxesBought: 2, opened: ['bought:1'], items: [BOX_POOL.normal.at(-1)] })
  assert.equal((await openBox(app, token, 'bought:1')).status, 409, 'opened already')

  // Items won before count as owned too, so with all normal items owned the box pays coins.
  const second = (await (await openBox(app, token, 'bought:2', owned)).json()) as BoxResult
  assert.deepEqual([second.item, second.rarity, second.coins], [null, 'normal', BOX_COINS.normal])
  assert.equal(second.store.coins, BOX_COINS.normal)
  assert.equal((await openBox(app, token, 'bought:3')).status, 409)
  assert.equal((await openBox(app, token, 'nonsense')).status, 409)
  assert.equal((await post(app, '/api/shop/box', { owned: [] }, token)).status, 400)
})

test('the wardrobe from synced settings counts as owned', async () => {
  const { app, token, id } = await setup({ random: () => 0 })
  await syncAs(app, token, { cursor: 0, entries: [], settings: settings({ wardrobe: [BOX_POOL.normal[0]] }) })
  await send(app, coins(id, { product_id: 'box_1' }))
  const box = (await (await openBox(app, token, 'bought:1')).json()) as BoxResult
  assert.equal(box.item, BOX_POOL.normal[1])
})

test('bonus and challenge boxes need Plus', async () => {
  const { app, token, id } = await setup({ random: () => 0.99 })
  const lastWeek = addDays(monday, -7)
  const challengeKey = boxChallenge(thisMonth)
  await syncAs(app, token, { cursor: 0, entries: [], settings: settings({ bonus: { [lastWeek]: 1, [monday]: 0.5 }, challenges: [challengeKey] }) })
  for (const source of [`bonus:${lastWeek}`, `challenge:${challengeKey}`]) {
    const res = await openBox(app, token, source)
    assert.equal(res.status, 403)
    assert.equal(((await res.json()) as { code: string }).code, 'PLUS_REQUIRED')
  }
  assert.equal((await openBox(app, token, `bonus:${monday}`)).status, 409, 'bonus path not walked to the end')

  await send(app, event(id))
  const bonus = (await (await openBox(app, token, `bonus:${lastWeek}`)).json()) as BoxResult
  assert.equal(bonus.rarity, 'legendary', 'Plus odds include legendaries')
  assert.equal((await openBox(app, token, `challenge:${challengeKey}`)).status, 200)
  assert.deepEqual((await getStore(app, token)).opened, [`bonus:${lastWeek}`, `challenge:${challengeKey}`])
})

test('bonus boxes open for 8 weeks and up to this week, challenge boxes for this and last month', async () => {
  const { app, token, id } = await setup()
  const [future, oldest, tooOld] = [addDays(monday, 14), addDays(monday, -56), addDays(monday, -63)]
  const [current, last, tooLate] = [thisMonth, monthBefore(thisMonth), monthBefore(monthBefore(thisMonth))].map(boxChallenge)
  const bonus = { [future]: 1, [oldest]: 1, [tooOld]: 1 }
  await syncAs(app, token, { cursor: 0, entries: [], settings: settings({ bonus, challenges: [current, last, tooLate] }) })
  await send(app, event(id))
  const sources = [future, oldest, tooOld].map((week) => `bonus:${week}`).concat([current, last, tooLate].map((key) => `challenge:${key}`))
  const statuses = []
  for (const source of sources) statuses.push((await openBox(app, token, source)).status)
  assert.deepEqual(statuses, [409, 200, 409, 200, 200, 409])
})

test('the sync answer carries the store and gifts can spend store coins', async () => {
  const { app, token, id } = await setup()
  await send(app, coins(id))
  const res = await syncAs(app, token, { cursor: 0, entries: [] })
  assert.deepEqual(res.store, { ...emptyStore, coins: 250 } satisfies StoreState)

  const friend = await signUp(app)
  await post(app, '/api/friends/requests', { userId: friend.body.user.id }, token)
  await post(app, `/api/friends/requests/${id}/accept`, {}, friend.token)
  const view = (await (await get(app, '/api/friends', friend.token)).json()) as FriendsResponse
  assert.equal(view.friends[0].balance, 250)
  assert.equal((await post(app, `/api/friends/${friend.body.user.id}/gift`, { amount: 200 }, token)).status, 200)
})

test('the REST refresh replaces the status from the event when REVENUECAT_API_KEY is set', async () => {
  const rc = fakeRevenueCat()
  rc.state.plus = MONTHLY
  const { app, db, id } = await setup({ apiKey: 'sk_test', fetch: rc.fetch })
  await send(app, event(id, { type: 'EXPIRATION', expiration_at_ms: T0 - DAY }))
  assert.deepEqual(rc.calls, [{ url: `https://api.revenuecat.com/v1/subscribers/${id}`, auth: 'Bearer sk_test' }])
  assert.deepEqual(storeState(db, id).plus, REFRESHED)

  const failing = (async () => new Response('nope', { status: 500 })) as typeof fetch
  const broken = await setup({ apiKey: 'sk_test', fetch: failing })
  await send(broken.app, event(broken.id))
  assert.equal(storeState(broken.db, broken.id).plus.active, true, 'a failed refresh keeps the status from the event')
})

test('a guest purchase reaches the account through the refresh on GET /api/store, at most every 10 minutes', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
  const rc = fakeRevenueCat()
  const { app, token } = await setup({ apiKey: 'sk_test', fetch: rc.fetch })
  await send(app, event('$RCAnonymousID:guest', { aliases: ['$RCAnonymousID:guest'] }))
  assert.equal((await getStore(app, token)).plus.active, false)

  rc.state.plus = MONTHLY // signing up aliased the guest to the account: RevenueCat sends no webhook for that
  assert.equal((await getStore(app, token)).plus.active, false, 'refreshed a moment ago')
  t.mock.timers.tick(10 * 60_000)
  assert.deepEqual((await getStore(app, token)).plus, REFRESHED)
  assert.equal(rc.calls.length, 2)

  const { app: noKey, token: noKeyToken } = await setup({ fetch: rc.fetch })
  await getStore(noKey, noKeyToken)
  assert.equal(rc.calls.length, 2, 'no REST calls without REVENUECAT_API_KEY')
})

test('a TRANSFER from an anonymous id refreshes the destination', async () => {
  const rc = fakeRevenueCat()
  rc.state.plus = MONTHLY
  const { app, db, id } = await setup({ apiKey: 'sk_test', fetch: rc.fetch })
  await send(app, { id: 'transfer-anon', type: 'TRANSFER', event_timestamp_ms: T0 + ++n * 10, transferred_from: ['$RCAnonymousID:x'], transferred_to: [id] })
  assert.deepEqual(rc.calls.map((call) => call.url), [`https://api.revenuecat.com/v1/subscribers/${id}`])
  assert.deepEqual(storeState(db, id).plus, REFRESHED)
})

test('events of unknown app user ids are purged after 30 days', async () => {
  const { app, db, id } = await setup()
  await send(app, coins('$RCAnonymousID:old'))
  await send(app, coins(id))
  const events = () => db.prepare('SELECT user_id FROM store_events').all().map((row) => (row as { user_id: string | null }).user_id)
  purgeExpired(db, new Date(Date.now() + 29 * DAY))
  assert.deepEqual(events(), [null, id])
  purgeExpired(db, new Date(Date.now() + 31 * DAY))
  assert.deepEqual(events(), [id])
})

test('account deletion removes the store rows', async () => {
  const { app, db, token, id } = await setup({ random: () => 0 })
  await send(app, event(id))
  await send(app, coins(id, { product_id: 'box_1' }))
  await openBox(app, token, 'bought:1')
  await getStore(app, token)
  const tables = ['store_events', 'plus_status', 'store_purchases', 'plus_coins', 'box_opens']
  assert.deepEqual(tables.map((t) => count(db, t, id)), [2, 1, 1, 1, 1])
  assert.equal((await del(app, '/api/me', {}, token)).status, 200)
  assert.deepEqual(tables.map((t) => count(db, t, id)), [0, 0, 0, 0, 0])
})
