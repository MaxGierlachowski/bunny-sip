import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyStore, entry, post, settings, signUp, syncAs, testApp } from './helpers.ts'

test('first push returns the pushed rows and a cursor', async () => {
  const { app } = await testApp()
  const { token } = await signUp(app)
  const res = await syncAs(app, token, { cursor: 0, entries: [entry('a'), entry('b', { drink: 'tea', amountMl: 300 })] })
  assert.ok(res.cursor > 0)
  assert.deepEqual(res.entries, [entry('a'), entry('b', { drink: 'tea', amountMl: 300 })])
  assert.equal(res.settings, null)
})

test('a second device pulls everything, then only changes after its cursor', async () => {
  const { app } = await testApp()
  const { token } = await signUp(app)
  const phone = await syncAs(app, token, { cursor: 0, entries: [entry('a'), entry('b')] })

  const watch = await syncAs(app, token, { cursor: 0, entries: [] })
  assert.deepEqual(watch.entries.map((e) => e.id), ['a', 'b'])
  assert.equal(watch.cursor, phone.cursor)

  const nothingNew = await syncAs(app, token, { cursor: watch.cursor, entries: [] })
  assert.deepEqual(nothingNew, { cursor: watch.cursor, entries: [], settings: null, gifts: { received: 0, sent: 0 }, store: emptyStore })

  await syncAs(app, token, { cursor: phone.cursor, entries: [entry('c')] })
  const later = await syncAs(app, token, { cursor: watch.cursor, entries: [] })
  assert.deepEqual(later.entries.map((e) => e.id), ['c'])
  assert.ok(later.cursor > watch.cursor)
})

test('last write wins by updatedAt: older pushes are ignored, newer ones win', async () => {
  const { app } = await testApp()
  const { token } = await signUp(app)
  const first = await syncAs(app, token, { cursor: 0, entries: [entry('a', { amountMl: 250, updatedAt: '2026-12-07T10:00:00.000Z' })] })

  const older = await syncAs(app, token, { cursor: first.cursor, entries: [entry('a', { amountMl: 999, updatedAt: '2026-12-07T09:00:00.000Z' })] })
  assert.deepEqual(older.entries, [])
  const same = await syncAs(app, token, { cursor: first.cursor, entries: [entry('a', { amountMl: 999, updatedAt: '2026-12-07T10:00:00.000Z' })] })
  assert.deepEqual(same.entries, [])

  const newer = await syncAs(app, token, { cursor: first.cursor, entries: [entry('a', { amountMl: 500, updatedAt: '2026-12-07T11:00:00+01:00' })] })
  assert.deepEqual(newer.entries, [])

  const newest = await syncAs(app, token, { cursor: first.cursor, entries: [entry('a', { amountMl: 500, updatedAt: '2026-12-07T12:00:00+01:00' })] })
  assert.equal(newest.entries.length, 1)
  assert.equal(newest.entries[0].amountMl, 500)
  assert.equal(newest.entries[0].updatedAt, '2026-12-07T11:00:00.000Z', 'timestamps are normalised to UTC')

  const all = await syncAs(app, token, { cursor: 0, entries: [] })
  assert.equal(all.entries[0].amountMl, 500)
})

test('deletions sync as tombstones', async () => {
  const { app } = await testApp()
  const { token } = await signUp(app)
  const first = await syncAs(app, token, { cursor: 0, entries: [entry('a')] })
  const deletedAt = '2026-12-07T12:00:00.000Z'
  await syncAs(app, token, { cursor: first.cursor, entries: [entry('a', { updatedAt: deletedAt, deletedAt })] })
  const other = await syncAs(app, token, { cursor: first.cursor, entries: [] })
  assert.deepEqual(other.entries, [entry('a', { updatedAt: deletedAt, deletedAt })])
  const fresh = await syncAs(app, token, { cursor: 0, entries: [] })
  assert.equal(fresh.entries[0].deletedAt, deletedAt)
})

test('settings sync as a whole, last write wins', async () => {
  const { app } = await testApp()
  const { token } = await signUp(app)
  const first = await syncAs(app, token, { cursor: 0, entries: [], settings: settings() })
  assert.deepEqual(first.settings, settings())

  const other = await syncAs(app, token, { cursor: 0, entries: [] })
  assert.deepEqual(other.settings, settings())
  assert.equal((await syncAs(app, token, { cursor: other.cursor, entries: [] })).settings, null)

  const stale = settings({ goalMl: 1000, updatedAt: '2026-12-06T08:00:00.000Z' })
  assert.equal((await syncAs(app, token, { cursor: other.cursor, entries: [], settings: stale })).settings, null)

  const fresh = settings({ goalMl: 2500, activity: 'high', weightKg: 70, fur: 'cocoa', wardrobe: ['party-hat', 'bird'], companion: 'bird', weather: 'snowfall', scene: 'night', updatedAt: '2026-12-08T08:00:00.000Z' })
  const res = await syncAs(app, token, { cursor: other.cursor, entries: [], settings: fresh })
  assert.deepEqual(res.settings, fresh)
})

test('invalid sync requests are rejected with 400', async () => {
  const { app } = await testApp()
  const { token } = await signUp(app)
  const bad = [
    'not json',
    {},
    { cursor: -1, entries: [] },
    { cursor: 0, entries: [entry('a', { drink: 'beer' as never })] },
    { cursor: 0, entries: [entry('a', { amountMl: 0 })] },
    { cursor: 0, entries: [entry('a', { amountMl: 5001 })] },
    { cursor: 0, entries: [entry('a', { amountMl: 12.5 })] },
    { cursor: 0, entries: [entry('a', { loggedAt: 'yesterday' })] },
    { cursor: 0, entries: [entry('a', { updatedAt: '2026-12-07' })] },
    { cursor: 0, entries: Array.from({ length: 1001 }, (_, i) => entry(`e${i}`)) },
    { cursor: 0, entries: [], settings: settings({ dayStart: '25:00' }) },
  ]
  for (const body of bad) {
    const res = await app.request('/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 80))
    assert.equal(((await res.json()) as { error: string }).error, 'Invalid sync request')
  }
  assert.equal((await syncAs(app, token, { cursor: 0, entries: [] })).entries.length, 0, 'nothing was stored')
})

test('bodies over 1 MB are rejected with 413', async () => {
  const { app } = await testApp()
  const { token } = await signUp(app)
  const res = await post(app, '/api/sync', { cursor: 0, entries: [], pad: 'x'.repeat(1024 * 1024) }, token)
  assert.equal(res.status, 413)
})

test('users only ever see their own rows', async () => {
  const { app } = await testApp()
  const alice = await signUp(app)
  const bob = await signUp(app)
  await syncAs(app, alice.token, { cursor: 0, entries: [entry('shared-id', { amountMl: 111 })], settings: settings({ bunnyName: 'Alice bunny' }) })
  const bobView = await syncAs(app, bob.token, { cursor: 0, entries: [] })
  assert.deepEqual(bobView.entries, [])
  assert.equal(bobView.settings, null)

  // Same entry id for Bob is a different row and does not touch Alice's.
  await syncAs(app, bob.token, { cursor: 0, entries: [entry('shared-id', { amountMl: 222, updatedAt: '2027-01-01T00:00:00.000Z' })] })
  const aliceView = await syncAs(app, alice.token, { cursor: 0, entries: [] })
  assert.equal(aliceView.entries[0].amountMl, 111)
  assert.equal(aliceView.settings?.bunnyName, 'Alice bunny')
})

test('a cursor ahead of the server sends everything again', async () => {
  const { app } = await testApp()
  const { token } = await signUp(app)
  await syncAs(app, token, { cursor: 0, entries: [entry('a')] })
  const res = await syncAs(app, token, { cursor: 1_000_000, entries: [] })
  assert.deepEqual(res.entries.map((e) => e.id), ['a'])
})
