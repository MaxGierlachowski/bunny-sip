process.env.TZ = 'Europe/Vienna'

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ACHIEVEMENTS, OUTFIT_IDS, achievementById, evaluateAchievements, newlyUnlocked, unlockedOutfits } from './achievements.ts'
import { entry, goalDays, local, settings } from './fixtures.ts'

const s = settings()

function byId(entries: Parameters<typeof evaluateAchievements>[0], today = local(2026, 12, 31)) {
  return Object.fromEntries(evaluateAchievements(entries, s, today).map((p) => [p.id, p]))
}

test('achievement list is complete and well formed', () => {
  assert.deepEqual(ACHIEVEMENTS.map((a) => a.id), [
    'first-sip', 'streak-3', 'streak-7', 'streak-14', 'streak-30', 'streak-100', 'goals-10', 'goals-50', 'goals-100', 'variety-5',
  ])
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.outfit)).size, ACHIEVEMENTS.length, 'every outfit unlocks once')
  for (const a of ACHIEVEMENTS) {
    assert.ok(OUTFIT_IDS.includes(a.outfit))
    assert.ok(a.title.de && a.title.en && a.description.de && a.description.en)
    assert.ok(a.target > 0)
  }
  assert.equal(achievementById('streak-7')?.outfit, 'sunhat')
  assert.equal(achievementById('nope'), undefined)
})

test('nothing unlocked without data', () => {
  const progress = evaluateAchievements([], s, local(2026, 12, 7))
  assert.equal(progress.length, ACHIEVEMENTS.length)
  assert.ok(progress.every((p) => !p.unlocked && p.value === 0))
  assert.deepEqual(unlockedOutfits(progress), [])
})

test('first log unlocks the scarf, tombstones do not count', () => {
  assert.equal(byId([entry(local(2026, 12, 7), 100, 'water', { deletedAt: '2026-12-07T12:00:00Z' })])['first-sip'].unlocked, false)
  const p = byId([entry(local(2026, 12, 7), 100)])
  assert.deepEqual(p['first-sip'], { id: 'first-sip', value: 1, target: 1, unlocked: true })
  assert.deepEqual(p['streak-3'], { id: 'streak-3', value: 0, target: 3, unlocked: false })
})

test('streak achievements use the best streak, so a broken streak keeps its unlocks', () => {
  const p = byId(goalDays(2026, 12, [1, 2, 3, 4, 5, 6, 7, 8]))
  assert.equal(p['streak-3'].unlocked, true)
  assert.equal(p['streak-7'].unlocked, true)
  assert.deepEqual(p['streak-14'], { id: 'streak-14', value: 8, target: 14, unlocked: false })
})

test('goal achievements count goal days, progress is capped at the target', () => {
  const days = Array.from({ length: 12 }, (_, i) => i * 2 + 1)
  const p = byId(goalDays(2026, 10, days))
  assert.deepEqual(p['goals-10'], { id: 'goals-10', value: 10, target: 10, unlocked: true })
  assert.deepEqual(p['goals-50'], { id: 'goals-50', value: 12, target: 50, unlocked: false })
  assert.equal(p['streak-3'].unlocked, false)
})

test('variety counts different drink types', () => {
  const at = local(2026, 12, 7)
  const four = [entry(at, 100, 'water'), entry(at, 100, 'tea'), entry(at, 100, 'tea'), entry(at, 100, 'milk'), entry(at, 100, 'soup')]
  assert.equal(byId(four)['variety-5'].value, 4)
  assert.equal(byId([...four, entry(at, 100, 'juice')])['variety-5'].unlocked, true)
})

test('unlockedOutfits and newlyUnlocked', () => {
  const before = evaluateAchievements([], s, local(2026, 12, 7))
  const after = evaluateAchievements(goalDays(2026, 12, [5, 6, 7]), s, local(2026, 12, 7))
  assert.deepEqual(unlockedOutfits(after), ['scarf', 'bow'])
  assert.deepEqual(newlyUnlocked(before, after), ['first-sip', 'streak-3'])
  assert.deepEqual(newlyUnlocked(after, after), [])
})
