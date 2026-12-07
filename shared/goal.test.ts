import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultCups, defaultSettings, recommendGoal } from './goal.ts'

test('recommendGoal uses about 33 ml per kg rounded to 50', () => {
  assert.equal(recommendGoal({ weightKg: 60 }), 2000)
  assert.equal(recommendGoal({ weightKg: 70 }), 2300)
  assert.equal(recommendGoal({ weightKg: 70, activity: 'low' }), 2300)
  assert.equal(recommendGoal({ weightKg: 70, activity: 'medium' }), 2650)
  assert.equal(recommendGoal({ weightKg: 70, activity: 'high' }), 3000)
})

test('recommendGoal defaults to 2000 without a weight', () => {
  assert.equal(recommendGoal({}), 2000)
  assert.equal(recommendGoal({ weightKg: null }), 2000)
  assert.equal(recommendGoal({ weightKg: 0 }), 2000)
  assert.equal(recommendGoal({ weightKg: -5 }), 2000)
  assert.equal(recommendGoal({ activity: 'high' }), 2700)
})

test('recommendGoal clamps to 1200..5000', () => {
  assert.equal(recommendGoal({ weightKg: 20 }), 1200)
  assert.equal(recommendGoal({ weightKg: 200, activity: 'high' }), 5000)
})

test('default cups', () => {
  assert.deepEqual(
    defaultCups().map((c) => [c.id, c.name, c.drink, c.amountMl]),
    [['glass', 'Glass', 'water', 250], ['mug', 'Mug', 'tea', 300], ['bottle', 'Bottle', 'water', 500]],
  )
  assert.deepEqual(defaultCups('de').map((c) => c.name), ['Glas', 'Tasse', 'Flasche'])
})

test('defaultSettings is complete', () => {
  const now = new Date('2026-12-07T10:00:00Z')
  const s = defaultSettings(now)
  assert.equal(s.goalMl, 2000)
  assert.equal(s.units, 'ml')
  assert.equal(s.dayStart, '04:00')
  assert.equal(s.wake, '07:00')
  assert.equal(s.sleep, '23:00')
  assert.deepEqual(s.reminders, { enabled: false, intervalMin: 90, smart: true })
  assert.equal(s.bunnyName, 'Hops')
  assert.equal(s.outfit, null)
  assert.equal(s.cups.length, 3)
  assert.equal(s.updatedAt, '2026-12-07T10:00:00.000Z')
  assert.notEqual(defaultSettings(now).cups, s.cups, 'fresh arrays per call')
})
