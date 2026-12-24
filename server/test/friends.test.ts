import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pushesSettled } from '../src/push.ts'
import { MAX_GIFT, type FriendSearchResponse, type FriendStatus, type FriendsResponse, type GiftTotals } from '../../shared/types.ts'
import { del, entry, fakePush, get, pairWatch, post, settings, signUp, syncAs, testApp, type App } from './helpers.ts'

type User = { token: string; id: string; email: string }

async function setup() {
  const push = fakePush()
  const { app, db } = await testApp({ push: push.sender })
  const user = async (name: string, email?: string): Promise<User> => {
    const { token, body } = await signUp(app, email, undefined, name)
    return { token, id: body.user.id, email: body.user.email }
  }
  /** Messages sent since the last call, as "token kind: title / body". */
  const pushes = async () => {
    await pushesSettled()
    return push.sent.splice(0).map(({ token, message }) => `${token} ${message.data.kind}: ${message.title} / ${message.body}`)
  }
  return { app, db, push, user, pushes }
}

const friends = async (app: App, user: User) => (await (await get(app, '/api/friends', user.token)).json()) as FriendsResponse
const search = (app: App, user: User, email: string) => post(app, '/api/friends/search', { email }, user.token)
const request = async (app: App, from: User, to: User) => (await (await post(app, '/api/friends/requests', { userId: to.id }, from.token)).json()) as { relation: string }
const registerToken = (app: App, user: User, token: string, lang = 'en') => post(app, '/api/push/token', { token, platform: 'android', lang }, user.token)

async function befriend(app: App, a: User, b: User) {
  await request(app, a, b)
  assert.equal((await post(app, `/api/friends/requests/${a.id}/accept`, {}, b.token)).status, 200)
}

/** Always later than the last one: the server drops a status of the same millisecond. */
let lastUpdate = 0
const nextUpdate = () => new Date((lastUpdate = Math.max(Date.now(), lastUpdate + 1))).toISOString()

function status(patch: Partial<FriendStatus> = {}): FriendStatus {
  return {
    dayKey: '2026-12-07',
    todayMl: 500,
    goalMl: 2000,
    weekKey: '2026-12-07',
    weekWalked: 0.25,
    streakDays: 3,
    coins: 0,
    updatedAt: nextUpdate(),
    ...patch,
  }
}

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

test('search finds exact e-mail addresses only, ignoring case and spaces, and never returns addresses', async () => {
  const { app, user } = await setup()
  const me = await user('Me')
  const hop = await user('Hop', 'Hop.Bunny@Example.com')
  await syncAs(app, hop.token, { cursor: 0, entries: [], settings: settings({ bunnyName: 'Hoppel', fur: 'cocoa', outfit: 'party-hat' }) })

  const res = await search(app, me, '  HOP.bunny@example.COM ')
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), {
    user: { id: hop.id, name: 'Hop', bunnyName: 'Hoppel', fur: 'cocoa', outfit: 'party-hat', buddy: null },
    relation: 'none',
  } satisfies FriendSearchResponse)

  for (const partial of ['hop.bunny@example', 'hop.bunny', '%@example.com']) {
    assert.deepEqual(await (await search(app, me, partial)).json(), { user: null, relation: 'none' })
  }
  const self = (await (await search(app, me, me.email)).json()) as FriendSearchResponse
  assert.equal(self.relation, 'self')
  assert.deepEqual(self.user, { id: me.id, name: 'Me', bunnyName: '', fur: null, outfit: null, buddy: null })
  assert.equal((await search(app, me, '')).status, 400)
})

test('friends see the drink buddy only while its owner has Plus', async () => {
  const { app, db, user } = await setup()
  const me = await user('Me')
  const hop = await user('Hop')
  await syncAs(app, hop.token, { cursor: 0, entries: [], settings: settings({ buddy: 'llama' }) })
  const buddy = async () => ((await (await search(app, me, hop.email)).json()) as FriendSearchResponse).user?.buddy
  assert.equal(await buddy(), null)
  db.prepare('INSERT INTO plus_status (user_id, active, until, plan, trial, updated) VALUES (?, 1, NULL, ?, 0, ?)').run(hop.id, 'yearly', new Date().toISOString())
  assert.equal(await buddy(), 'llama')
})

test('search is limited to 20 per hour per account', async () => {
  const { app, user } = await setup()
  const me = await user('Me')
  for (let i = 0; i < 20; i++) assert.equal((await search(app, me, `nobody${i}@example.com`)).status, 200)
  const limited = await search(app, me, 'nobody@example.com')
  assert.equal(limited.status, 429)
  assert.equal(((await limited.json()) as { code: string }).code, 'TOO_MANY_REQUESTS')
  assert.ok(Number(limited.headers.get('x-retry-after')) > 3500)
  assert.equal((await search(app, await user('Other'), 'nobody@example.com')).status, 200)
})

test('request, accept, and the pushes for both', async () => {
  const { app, user, pushes } = await setup()
  const ann = await user('Ann')
  const ben = await user('Ben')
  await registerToken(app, ann, 'ann-phone')
  await registerToken(app, ben, 'ben-phone', 'de')

  assert.deepEqual(await request(app, ann, ben), { relation: 'outgoing' })
  assert.deepEqual(await request(app, ann, ben), { relation: 'outgoing' }, 'asking again changes nothing')
  assert.deepEqual(await pushes(), ['ben-phone request: Ann / Möchte mit dir befreundet sein.'])
  assert.equal(((await (await search(app, ben, ann.email)).json()) as FriendSearchResponse).relation, 'incoming')

  const annView = await friends(app, ann)
  assert.deepEqual(annView.outgoing.map((r) => [r.id, r.name]), [[ben.id, 'Ben']])
  assert.ok(annView.outgoing[0].createdAt)
  assert.deepEqual((await friends(app, ben)).incoming.map((r) => r.id), [ann.id])

  const accepted = await post(app, `/api/friends/requests/${ann.id}/accept`, {}, ben.token)
  assert.deepEqual(await accepted.json(), { relation: 'friends' })
  assert.deepEqual(await pushes(), ['ann-phone accepted: Ben / Accepted your friend request.'])
  assert.deepEqual((await post(app, `/api/friends/requests/${ann.id}/accept`, {}, ben.token)).status, 200, 'accepting twice is fine')

  for (const [me, other] of [[ann, ben], [ben, ann]]) {
    const view = await friends(app, me)
    assert.equal(view.me, me.id)
    assert.deepEqual(view.friends.map((f) => f.id), [other.id])
    assert.deepEqual([view.incoming, view.outgoing], [[], []])
  }
  assert.deepEqual(await request(app, ben, ann), { relation: 'friends' })
  assert.deepEqual(await pushes(), [])
})

test('a request to someone who already asked makes friends at once', async () => {
  const { app, user, pushes } = await setup()
  const ann = await user('Ann')
  const ben = await user('Ben')
  await registerToken(app, ann, 'ann-phone')
  await request(app, ann, ben)
  assert.deepEqual(await request(app, ben, ann), { relation: 'friends' })
  assert.deepEqual(await pushes(), ['ann-phone accepted: Ben / Accepted your friend request.'])
  assert.equal((await friends(app, ann)).friends.length, 1)
})

test('decline, cancel and remove', async () => {
  const { app, user, pushes } = await setup()
  const ann = await user('Ann')
  const ben = await user('Ben')
  await registerToken(app, ben, 'ben-phone')

  await request(app, ann, ben)
  assert.deepEqual(await (await post(app, `/api/friends/requests/${ann.id}/decline`, {}, ben.token)).json(), { relation: 'none' })
  assert.deepEqual((await friends(app, ann)).outgoing, [])
  assert.equal((await post(app, `/api/friends/requests/${ann.id}/accept`, {}, ben.token)).status, 404, 'nothing left to accept')

  await request(app, ann, ben)
  assert.deepEqual(await (await del(app, `/api/friends/${ben.id}`, {}, ann.token)).json(), { relation: 'none' })
  assert.deepEqual((await friends(app, ben)).incoming, [])
  await request(app, ann, ben)
  assert.deepEqual(await pushes(), ['ben-phone request: Ann / Wants to be friends.'], 'asking, cancelling and asking again rings once an hour')

  await post(app, `/api/friends/requests/${ann.id}/accept`, {}, ben.token)
  assert.deepEqual(await (await del(app, `/api/friends/${ann.id}`, {}, ben.token)).json(), { relation: 'none' })
  assert.deepEqual((await friends(app, ann)).friends, [])
  assert.deepEqual((await friends(app, ben)).friends, [])
})

test('bad friend requests', async () => {
  const { app, db, user } = await setup()
  const ann = await user('Ann')
  const self = await post(app, '/api/friends/requests', { userId: ann.id }, ann.token)
  assert.equal(self.status, 400)
  assert.equal(((await self.json()) as { code: string }).code, 'SELF')
  const unknown = await post(app, '/api/friends/requests', { userId: 'no-such-user' }, ann.token)
  assert.equal(unknown.status, 404)
  assert.equal(((await unknown.json()) as { code: string }).code, 'NOT_FOUND')
  for (const body of [{}, { userId: '' }, { userId: 'x'.repeat(65) }, { userId: 42 }]) {
    const res = await post(app, '/api/friends/requests', body, ann.token)
    assert.equal(res.status, 400)
    assert.equal(((await res.json()) as { code: string }).code, 'INVALID_REQUEST')
  }
  assert.equal((await get(app, '/api/friends')).status, 401)

  // At most 200 friends plus open requests.
  const insert = db.prepare("INSERT INTO friend_requests VALUES (?, ?, '2026-12-07T08:00:00.000Z')")
  for (let i = 0; i < 200; i++) insert.run(ann.id, `someone-${i}`)
  const full = await post(app, '/api/friends/requests', { userId: (await user('Ben')).id }, ann.token)
  assert.equal(full.status, 400)
  assert.equal(((await full.json()) as { code: string }).code, 'FRIEND_LIMIT')
  const toFull = await post(app, '/api/friends/requests', { userId: ann.id }, (await user('Cid')).token)
  assert.equal(toFull.status, 400)
})

test('the friends list shows profiles, status and balance, but no e-mail addresses', async () => {
  const { app, user } = await setup()
  const ann = await user('Ann')
  const ben = await user('Ben')
  await befriend(app, ann, ben)
  const benStatus = status({ coins: 120, todayMl: 900 })
  await syncAs(app, ben.token, { cursor: 0, entries: [], settings: settings({ bunnyName: 'Benny', fur: 'caramel', outfit: 'sunglasses' }), status: benStatus })
  await syncAs(app, ann.token, { cursor: 0, entries: [], status: status({ coins: 50 }) })
  await post(app, `/api/friends/${ann.id}/gift`, { amount: 20 }, ben.token)
  await post(app, `/api/friends/${ben.id}/gift`, { amount: 5 }, ann.token)

  const res = await get(app, '/api/friends', ann.token)
  const text = await res.text()
  assert.ok(!text.includes('@'), 'no e-mail addresses')
  const view = JSON.parse(text) as FriendsResponse
  assert.deepEqual(view.friends, [
    { id: ben.id, name: 'Ben', bunnyName: 'Benny', fur: 'caramel', outfit: 'sunglasses', buddy: null, status: benStatus, balance: 120 + 5 - 20 },
  ])
  assert.deepEqual(
    view.gifts.map((g) => [g.fromId, g.toId, g.amount]),
    [[ann.id, ben.id, 5], [ben.id, ann.id, 20]],
  )

  // An older status does not replace a newer one.
  await syncAs(app, ben.token, { cursor: 0, entries: [], status: status({ coins: 1, updatedAt: '2026-01-01T00:00:00.000Z' }) })
  assert.equal((await friends(app, ann)).friends[0].status?.coins, 120)
})

test('gifts: friends only, limited by the balance, totals come with every sync', async () => {
  const { app, user, pushes } = await setup()
  const ann = await user('Ann')
  const ben = await user('Ben')
  const stranger = await user('Cid')
  await befriend(app, ann, ben)
  await registerToken(app, ben, 'ben-phone')
  await pushes()

  const gift = (from: User, to: User, amount: unknown) => post(app, `/api/friends/${to.id}/gift`, { amount }, from.token)
  const poor = await gift(ann, ben, 1)
  assert.equal(poor.status, 400)
  assert.equal(((await poor.json()) as { code: string }).code, 'INSUFFICIENT_COINS', 'no status yet: no coins')

  await syncAs(app, ann.token, { cursor: 0, entries: [], status: status({ coins: 100 }) })
  const sent = await gift(ann, ben, 30)
  assert.equal(sent.status, 200)
  assert.deepEqual(await sent.json(), { gifts: { received: 0, sent: 30 } })
  assert.deepEqual(await pushes(), ['ben-phone gift: Ann / Sent you 30 coins.'])
  assert.equal(((await (await gift(ann, ben, 71)).json()) as { code: string }).code, 'INSUFFICIENT_COINS')
  assert.equal((await gift(ann, ben, 70)).status, 200)

  assert.deepEqual((await syncAs(app, ben.token, { cursor: 0, entries: [] })).gifts, { received: 100, sent: 0 } satisfies GiftTotals)
  assert.deepEqual((await syncAs(app, ann.token, { cursor: 0, entries: [] })).gifts, { received: 0, sent: 100 })
  assert.equal((await gift(ben, ann, 100)).status, 200, 'received coins can be passed on')

  for (const amount of [0, -5, 1.5, MAX_GIFT + 1, '10']) assert.equal((await gift(ann, ben, amount)).status, 400, String(amount))
  assert.equal((await gift(ann, stranger, 1)).status, 403)
  assert.equal((await post(app, '/api/friends/no-such-user/gift', { amount: 1 }, ann.token)).status, 404)
})

test('nudges: friends only, once an hour per pair', async () => {
  const { app, db, user, pushes } = await setup()
  const ann = await user('Ann')
  const ben = await user('Ben')
  await befriend(app, ann, ben)
  await registerToken(app, ben, 'ben-phone', 'de')
  await pushes()

  assert.deepEqual(await (await post(app, `/api/friends/${ben.id}/nudge`, {}, ann.token)).json(), { ok: true })
  assert.deepEqual(await pushes(), ['ben-phone nudge: Ann / Stupst dich an: Zeit für einen Schluck!'])
  const again = await post(app, `/api/friends/${ben.id}/nudge`, {}, ann.token)
  assert.equal(again.status, 429)
  assert.equal(((await again.json()) as { code: string }).code, 'TOO_MANY_REQUESTS')
  assert.equal((await post(app, `/api/friends/${ann.id}/nudge`, {}, ben.token)).status, 200, 'the other way round is a different pair')

  db.prepare("UPDATE push_log SET sent_at = ? WHERE kind = 'nudge'").run(minutesAgo(61))
  assert.equal((await post(app, `/api/friends/${ben.id}/nudge`, {}, ann.token)).status, 200)
  assert.equal((await post(app, `/api/friends/${ann.id}/nudge`, {}, (await user('Cid')).token)).status, 403)
})

test('watch tokens can sync but not use friends or push routes', async () => {
  const { app, user } = await setup()
  const ann = await user('Ann')
  const ben = await user('Ben')
  const watch = await pairWatch(app, ann.token)
  await syncAs(app, watch, { cursor: 0, entries: [entry('from-watch')] })
  const calls = [
    get(app, '/api/friends', watch),
    post(app, '/api/friends/search', { email: ben.email }, watch),
    post(app, '/api/friends/requests', { userId: ben.id }, watch),
    post(app, `/api/friends/requests/${ben.id}/accept`, {}, watch),
    post(app, `/api/friends/requests/${ben.id}/decline`, {}, watch),
    del(app, `/api/friends/${ben.id}`, {}, watch),
    post(app, `/api/friends/${ben.id}/gift`, { amount: 1 }, watch),
    post(app, `/api/friends/${ben.id}/nudge`, {}, watch),
    post(app, '/api/push/token', { token: 't', platform: 'android', lang: 'en' }, watch),
    del(app, '/api/push/token', { token: 't' }, watch),
  ]
  for (const res of await Promise.all(calls)) assert.equal(res.status, 403, res.url)
})

test('syncing a fresh drink tells friends, at most once every two hours', async () => {
  const { app, db, user, pushes } = await setup()
  const ann = await user('Ann')
  const ben = await user('Ben')
  const cid = await user('Cid')
  await befriend(app, ann, ben)
  await befriend(app, ann, cid)
  await registerToken(app, ben, 'ben-phone')
  await registerToken(app, cid, 'cid-phone', 'de')
  await pushes()

  const drink = (id: string, patch: Parameters<typeof entry>[1] = {}) => entry(id, { loggedAt: minutesAgo(10), updatedAt: minutesAgo(10), ...patch })
  await syncAs(app, ann.token, { cursor: 0, entries: [drink('old', { loggedAt: minutesAgo(200) }), drink('gone', { deletedAt: minutesAgo(1) })] })
  assert.deepEqual(await pushes(), [], 'old and deleted drinks are no news')

  await syncAs(app, ann.token, { cursor: 0, entries: [drink('a', { amountMl: 200, loggedAt: minutesAgo(30) }), drink('b', { amountMl: 330 })] })
  assert.deepEqual((await pushes()).sort(), [
    'ben-phone drink: Ann / Just drank 330 ml. Join in!',
    'cid-phone drink: Ann / Hat gerade 330 ml getrunken. Trink doch mit!',
  ])
  await syncAs(app, ann.token, { cursor: 0, entries: [drink('c')] })
  assert.deepEqual(await pushes(), [], 'two hours between drink pushes')

  db.prepare("UPDATE push_log SET sent_at = ? WHERE kind = 'drink'").run(minutesAgo(121))
  await syncAs(app, ann.token, { cursor: 0, entries: [drink('b', { amountMl: 500, updatedAt: minutesAgo(1) })] })
  assert.deepEqual(await pushes(), [], 'an edited drink is no news')
  await syncAs(app, ann.token, { cursor: 0, entries: [drink('d', { amountMl: 150 })] })
  assert.equal((await pushes()).length, 2)

  // Friends who turned friend alerts off hear nothing; strangers never do.
  await syncAs(app, ben.token, { cursor: 0, entries: [], settings: settings({ friendAlerts: false }) })
  db.prepare("UPDATE push_log SET sent_at = ? WHERE kind = 'drink'").run(minutesAgo(121))
  await syncAs(app, ann.token, { cursor: 0, entries: [drink('e')] })
  assert.deepEqual(await pushes(), ['cid-phone drink: Ann / Hat gerade 250 ml getrunken. Trink doch mit!'])
})

test('reaching the daily goal tells friends once per day', async () => {
  const { app, user, pushes } = await setup()
  const ann = await user('Ann')
  const ben = await user('Ben')
  await befriend(app, ann, ben)
  await registerToken(app, ben, 'ben-phone')
  await pushes()
  const sync = (patch: Partial<FriendStatus>) => syncAs(app, ann.token, { cursor: 0, entries: [], status: status(patch) })

  await sync({ todayMl: 1500 })
  assert.deepEqual(await pushes(), [])
  await sync({ todayMl: 2000 })
  assert.deepEqual(await pushes(), ["ben-phone goal: Ann / Reached today's goal!"])
  await sync({ todayMl: 2500 })
  await sync({ todayMl: 1000 })
  await sync({ todayMl: 2100 })
  assert.deepEqual(await pushes(), [], 'once per day')
  await sync({ dayKey: '2026-12-08', todayMl: 2000 })
  assert.deepEqual(await pushes(), ["ben-phone goal: Ann / Reached today's goal!"])

  await syncAs(app, ben.token, { cursor: 0, entries: [], settings: settings({ friendAlerts: false }) })
  await sync({ dayKey: '2026-12-09', todayMl: 2000 })
  assert.deepEqual(await pushes(), [])
})

test('invalid friend status is rejected with the sync', async () => {
  const { app, user } = await setup()
  const ann = await user('Ann')
  const bad = [
    status({ dayKey: '7.12.2026' }),
    status({ weekKey: '2026-12-07T00:00:00Z' }),
    status({ todayMl: -1 }),
    status({ goalMl: 0 }),
    status({ weekWalked: 6.5 }),
    status({ streakDays: 1.5 }),
    status({ coins: 1e9 }),
    status({ updatedAt: 'now' }),
    { ...status(), coins: undefined },
  ]
  for (const s of bad) assert.equal((await post(app, '/api/sync', { cursor: 0, entries: [], status: s }, ann.token)).status, 400, JSON.stringify(s))
  assert.equal((await post(app, '/api/sync', { cursor: 0, entries: [], status: status({ weekWalked: 2.25, coins: -10 }) }, ann.token)).status, 200)
})

test('push tokens: register, move to another account, delete, drop invalid ones', async () => {
  const { app, db, push, user, pushes } = await setup()
  const ann = await user('Ann')
  const ben = await user('Ben')
  const owner = (token: string) => (db.prepare('SELECT user_id FROM push_tokens WHERE token = ?').get(token) as { user_id: string } | undefined)?.user_id

  assert.equal((await registerToken(app, ann, 'shared-phone')).status, 200)
  assert.equal(owner('shared-phone'), ann.id)
  await registerToken(app, ben, 'shared-phone', 'de')
  assert.equal(owner('shared-phone'), ben.id, 'signing in with another account moves the token')

  assert.equal((await del(app, '/api/push/token', { token: 'shared-phone' }, ann.token)).status, 200)
  assert.equal(owner('shared-phone'), ben.id, 'only the owner can delete it')
  await del(app, '/api/push/token', { token: 'shared-phone' }, ben.token)
  assert.equal(owner('shared-phone'), undefined)

  for (const body of [{ token: '', platform: 'android', lang: 'en' }, { token: 't', platform: 'web', lang: 'en' }, { token: 't', platform: 'ios', lang: 'fr' }, { token: 'x'.repeat(4097), platform: 'ios', lang: 'en' }]) {
    assert.equal((await post(app, '/api/push/token', body, ann.token)).status, 400)
  }

  for (let i = 0; i < 12; i++) await registerToken(app, ann, `device-${i}`)
  assert.equal((db.prepare('SELECT count(*) AS n FROM push_tokens WHERE user_id = ?').get(ann.id) as { n: number }).n, 10)
  assert.equal(owner('device-0'), undefined, 'the oldest go first')

  push.invalid.add('device-5')
  await befriend(app, ben, ann)
  await pushes()
  assert.equal(owner('device-5'), undefined, 'FCM did not know it anymore')
  assert.equal(owner('device-6'), ann.id)
})

test('deleting an account removes its friends, requests, gifts, status and push data', async () => {
  const { app, db, user } = await setup()
  const ann = await user('Ann')
  const ben = await user('Ben')
  const cid = await user('Cid')
  await befriend(app, ann, ben)
  await request(app, cid, ann)
  await registerToken(app, ann, 'ann-phone')
  await syncAs(app, ann.token, { cursor: 0, entries: [entry('a', { loggedAt: minutesAgo(1) })], status: status({ coins: 50 }) })
  await post(app, `/api/friends/${ben.id}/gift`, { amount: 10 }, ann.token)
  await post(app, `/api/friends/${ben.id}/nudge`, {}, ann.token)
  await post(app, `/api/friends/${ann.id}/nudge`, {}, ben.token)
  await pushesSettled()

  assert.equal((await app.request('/api/me', { method: 'DELETE', headers: { authorization: `Bearer ${ann.token}` } })).status, 200)
  const tables: [string, string][] = [
    ['friends', 'user_id = ?1 OR friend_id = ?1'],
    ['friend_requests', 'from_id = ?1 OR to_id = ?1'],
    ['gifts', 'from_id = ?1 OR to_id = ?1'],
    ['push_log', 'from_id = ?1 OR to_id = ?1'],
    ['push_tokens', 'user_id = ?1'],
    ['friend_status', 'user_id = ?1'],
  ]
  for (const [table, where] of tables) {
    assert.equal((db.prepare(`SELECT count(*) AS n FROM ${table} WHERE ${where}`).get(ann.id) as { n: number }).n, 0, table)
  }
  assert.deepEqual((await friends(app, ben)).friends, [])
  assert.deepEqual((await friends(app, cid)).outgoing, [])
})
