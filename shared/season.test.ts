import assert from 'node:assert/strict'
import { test } from 'node:test'
import { christmasLook, daysToChristmasEve, isChristmas } from './season.ts'

test('christmas runs from 1 December to 6 January', () => {
  assert.equal(isChristmas('2026-11-30'), false)
  assert.equal(isChristmas('2026-12-01'), true)
  assert.equal(isChristmas('2027-01-06'), true)
  assert.equal(isChristmas('2027-01-07'), false)
})

test('the look can be turned off and counts down to Christmas Eve', () => {
  assert.equal(christmasLook({}, '2026-12-14'), true)
  assert.equal(christmasLook({ christmasLook: false }, '2026-12-14'), false)
  assert.equal(daysToChristmasEve('2026-12-14'), 10)
  assert.equal(daysToChristmasEve('2026-12-24'), 0)
  assert.equal(daysToChristmasEve('2026-12-25'), null)
})
