import assert from 'node:assert/strict'
import { test } from 'node:test'
import { settings } from './fixtures.ts'
import { changedSince, editEntry, mergeEntries, mergeSettings, newEntry, restoreEntry, softDelete, uuidv7 } from './sync.ts'
import type { DrinkEntry } from './types.ts'

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const zeros = (n: number) => new Uint8Array(n)
const ones = (n: number) => new Uint8Array(n).fill(0xff)

function e(id: string, updatedAt: string, patch: Partial<DrinkEntry> = {}): DrinkEntry {
  return { id, drink: 'water', amountMl: 250, loggedAt: '2026-12-07T10:00:00.000Z', updatedAt, deletedAt: null, ...patch }
}

test('uuidv7 encodes the timestamp, version and variant', () => {
  const ms = Date.parse('2026-12-07T10:00:00.000Z')
  const id = uuidv7(ms, zeros)
  assert.match(id, UUID_V7)
  assert.equal(parseInt(id.replace(/-/g, '').slice(0, 12), 16), ms)
  assert.equal(id, `${ms.toString(16).padStart(12, '0').replace(/^(.{8})(.{4})$/, '$1-$2')}-7000-8000-000000000000`)
  assert.match(uuidv7(ms, ones), /-7fff-bfff-ffffffffffff$/)
})

test('uuidv7 with crypto randomness is unique and time sortable', () => {
  const ids = Array.from({ length: 200 }, () => uuidv7())
  for (const id of ids) assert.match(id, UUID_V7)
  assert.equal(new Set(ids).size, ids.length)
  const early = uuidv7(Date.parse('2026-01-01T00:00:00Z'))
  const late = uuidv7(Date.parse('2026-01-01T00:00:00.001Z'))
  assert.ok(early < late)
  assert.match(uuidv7(0, zeros), /^00000000-0000-7000-8000-/)
})

test('newEntry fills ids and timestamps', () => {
  const now = new Date('2026-12-07T10:00:00.000Z')
  const entry = newEntry({ drink: 'tea', amountMl: 299.6 }, now, zeros)
  assert.deepEqual(entry, {
    id: uuidv7(now.getTime(), zeros),
    drink: 'tea',
    amountMl: 300,
    loggedAt: '2026-12-07T10:00:00.000Z',
    updatedAt: '2026-12-07T10:00:00.000Z',
    deletedAt: null,
  })
  assert.match(newEntry({ drink: 'water', amountMl: 250 }, now).id, UUID_V7)
})

test('newEntry backfills loggedAt from a Date or string', () => {
  const now = new Date('2026-12-07T10:00:00.000Z')
  assert.equal(newEntry({ drink: 'water', amountMl: 250, loggedAt: new Date('2026-12-06T08:00:00Z') }, now).loggedAt, '2026-12-06T08:00:00.000Z')
  assert.equal(newEntry({ drink: 'water', amountMl: 250, loggedAt: '2026-12-06T09:00:00+01:00' }, now).loggedAt, '2026-12-06T08:00:00.000Z')
})

test('editEntry changes only patched fields and bumps updatedAt', () => {
  const before = e('a', '2026-12-07T10:00:00.000Z')
  const now = new Date('2026-12-07T11:00:00.000Z')
  assert.deepEqual(editEntry(before, { amountMl: 330.2 }, now), { ...before, amountMl: 330, updatedAt: '2026-12-07T11:00:00.000Z' })
  assert.deepEqual(editEntry(before, { drink: 'milk', loggedAt: new Date('2026-12-07T09:00:00Z') }, now), {
    ...before, drink: 'milk', loggedAt: '2026-12-07T09:00:00.000Z', updatedAt: '2026-12-07T11:00:00.000Z',
  })
  assert.equal(before.updatedAt, '2026-12-07T10:00:00.000Z', 'input untouched')
})

test('softDelete and restoreEntry', () => {
  const now = new Date('2026-12-07T11:00:00.000Z')
  const gone = softDelete(e('a', '2026-12-07T10:00:00.000Z'), now)
  assert.equal(gone.deletedAt, '2026-12-07T11:00:00.000Z')
  assert.equal(gone.updatedAt, '2026-12-07T11:00:00.000Z')
  const back = restoreEntry(gone, new Date('2026-12-07T11:00:05.000Z'))
  assert.equal(back.deletedAt, null)
  assert.equal(back.updatedAt, '2026-12-07T11:00:05.000Z')
})

test('mergeEntries: last write wins, ties keep remote', () => {
  const local = [e('a', '2026-12-07T10:00:00.000Z', { amountMl: 100 }), e('b', '2026-12-07T12:00:00.000Z', { amountMl: 100 }), e('c', '2026-12-07T10:00:00.000Z', { amountMl: 100 })]
  const remote = [e('a', '2026-12-07T11:00:00.000Z', { amountMl: 200 }), e('b', '2026-12-07T11:00:00.000Z', { amountMl: 200 }), e('c', '2026-12-07T10:00:00.000Z', { amountMl: 200 })]
  const merged = Object.fromEntries(mergeEntries(local, remote).map((x) => [x.id, x.amountMl]))
  assert.deepEqual(merged, { a: 200, b: 100, c: 200 })
})

test('mergeEntries compares instants, not strings', () => {
  const local = [e('a', '2026-12-07T10:30:00+01:00', { amountMl: 100 })] // 09:30Z
  const remote = [e('a', '2026-12-07T10:00:00.000Z', { amountMl: 200 })]
  assert.equal(mergeEntries(local, remote)[0].amountMl, 200)
})

test('mergeEntries keeps tombstones and lets a newer delete win', () => {
  const local = [e('a', '2026-12-07T10:00:00.000Z')]
  const remote = [e('a', '2026-12-07T11:00:00.000Z', { deletedAt: '2026-12-07T11:00:00.000Z' }), e('t', '2026-12-07T11:00:00.000Z', { deletedAt: '2026-12-07T11:00:00.000Z' })]
  const merged = mergeEntries(local, remote)
  assert.equal(merged.length, 2)
  assert.ok(merged.every((x) => x.deletedAt))
  // a later local edit beats an older remote delete
  const revived = mergeEntries([e('a', '2026-12-07T12:00:00.000Z')], remote.slice(0, 1))
  assert.equal(revived[0].deletedAt, null)
})

test('mergeEntries unions, sorts by loggedAt and handles empty sides', () => {
  const x = e('x', '2026-12-07T10:00:00.000Z', { loggedAt: '2026-12-07T09:00:00.000Z' })
  const y = e('y', '2026-12-07T10:00:00.000Z', { loggedAt: '2026-12-07T08:00:00.000Z' })
  assert.deepEqual(mergeEntries([x], [y]).map((v) => v.id), ['y', 'x'])
  assert.deepEqual(mergeEntries([], []), [])
  assert.deepEqual(mergeEntries([x], []), [x])
  assert.deepEqual(mergeEntries([], [y]), [y])
})

test('changedSince returns newer entries including tombstones', () => {
  const entries = [e('a', '2026-12-07T10:00:00.000Z'), e('b', '2026-12-07T11:00:00.000Z', { deletedAt: '2026-12-07T11:00:00.000Z' }), e('c', '2026-12-07T09:00:00.000Z')]
  assert.deepEqual(changedSince(entries, '2026-12-07T10:00:00.000Z').map((v) => v.id), ['b'])
  assert.deepEqual(changedSince(entries, '2026-12-07T08:00:00.000Z').map((v) => v.id), ['a', 'b', 'c'])
  assert.deepEqual(changedSince(entries, null).map((v) => v.id), ['a', 'b', 'c'])
  assert.deepEqual(changedSince([], '2026-12-07T08:00:00.000Z'), [])
})

test('mergeSettings: newer wins, ties keep remote, null sides', () => {
  const older = settings({ goalMl: 1500, updatedAt: '2026-12-07T10:00:00.000Z' })
  const newer = settings({ goalMl: 2500, updatedAt: '2026-12-07T11:00:00.000Z' })
  assert.equal(mergeSettings(older, newer)?.goalMl, 2500)
  assert.equal(mergeSettings(newer, older)?.goalMl, 2500)
  assert.equal(mergeSettings({ ...older, goalMl: 1 }, older)?.goalMl, 1500)
  assert.equal(mergeSettings(null, older), older)
  assert.equal(mergeSettings(older, null), older)
  assert.equal(mergeSettings(null, null), null)
})
