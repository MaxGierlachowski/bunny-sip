process.env.TZ = 'Europe/Vienna'

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { friendStatus, todayShare } from './friends.ts'
import { rewards } from './rewards.ts'
import { entry, goalDays, local, settings } from './fixtures.ts'

const s = settings({ goalMl: 2000 })

test('friend status sums today, the week and the coins', () => {
  // Monday and Tuesday reached, 500 ml on Wednesday.
  const entries = [...goalDays(2026, 12, [7, 8]), entry(local(2026, 12, 9, 10), 500)]
  const status = friendStatus(entries, s, local(2026, 12, 9, 18))
  assert.equal(status.dayKey, '2026-12-09')
  assert.equal(status.todayMl, 500)
  assert.equal(status.goalMl, 2000)
  assert.equal(status.weekKey, '2026-12-07')
  assert.equal(status.weekWalked, 2.25)
  assert.equal(status.streakDays, 2)
  assert.equal(status.coins, rewards(entries, s).earned)
})

test('today share only counts a status from today', () => {
  const status = friendStatus([entry(local(2026, 12, 9, 10), 1000)], s, local(2026, 12, 9, 18))
  assert.equal(todayShare(status, '2026-12-09'), 0.5)
  assert.equal(todayShare(status, '2026-12-10'), 0)
  assert.equal(todayShare(null, '2026-12-09'), 0)
})

test('gifts move the balance', () => {
  const entries = goalDays(2026, 12, [7, 8])
  const { earned } = rewards(entries, s)
  assert.equal(rewards(entries, s, { received: 50, sent: 20 }).balance, earned + 30)
  assert.equal(rewards(entries, s, { received: 0, sent: earned + 99 }).balance, 0)
})
