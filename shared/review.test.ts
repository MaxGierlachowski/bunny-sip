import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shouldAskForReview } from './review.ts'

const DAY = 24 * 3600_000
const now = Date.parse('2027-03-01T12:00:00Z')
const ready = { asks: [], activeDays: 3, entries: 5, askedThisSession: false }

test('asks only after three active days and five drinks', () => {
  assert.equal(shouldAskForReview(ready, now), true)
  assert.equal(shouldAskForReview({ ...ready, activeDays: 2 }, now), false)
  assert.equal(shouldAskForReview({ ...ready, entries: 4 }, now), false)
})

test('at most once a session and once in 30 days', () => {
  assert.equal(shouldAskForReview({ ...ready, askedThisSession: true }, now), false)
  assert.equal(shouldAskForReview({ ...ready, asks: [now - 29 * DAY] }, now), false)
  assert.equal(shouldAskForReview({ ...ready, asks: [now - 31 * DAY] }, now), true)
})

test('at most three times a year', () => {
  const asks = [now - 100 * DAY, now - 200 * DAY, now - 300 * DAY]
  assert.equal(shouldAskForReview({ ...ready, asks }, now), false)
  assert.equal(shouldAskForReview({ ...ready, asks: [now - 100 * DAY, now - 200 * DAY, now - 400 * DAY] }, now), true)
})
