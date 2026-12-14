process.env.TZ = 'Europe/Vienna'

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { challengeProgress, challengeReward, challengesFor } from './challenges.ts'
import { entry, goalDays, local, settings } from './fixtures.ts'

test('December 2026 has the tea week for the dragon, the early bird for a box and the rainbow for coins', () => {
  const [tea, early, rainbow] = challengesFor('2026-12')
  assert.deepEqual([tea.id, early.id, rainbow.id], ['tea-week', 'early-bird', 'rainbow'])
  assert.deepEqual(tea.reward, { kind: 'item', id: 'dragon' })
  assert.deepEqual(early.reward, { kind: 'box' })
  assert.deepEqual(rainbow.reward, { kind: 'coins', coins: 100 })
  assert.deepEqual(challengesFor('2027-01')[0].reward, { kind: 'item', id: 'moon-cape' })
  assert.deepEqual(challengeReward('2026-12:tea-week'), { kind: 'item', id: 'dragon' })
  assert.equal(challengeReward('2026-12:steady'), undefined)
})

test('progress counts the month only and marks claims', () => {
  const entries = [
    ...[1, 2, 3, 4, 5].map((d) => entry(local(2026, 12, d), 250, 'tea')),
    entry(local(2026, 11, 30), 250, 'tea'),
    entry(local(2026, 12, 6, 8), 250, 'water'),
    entry(local(2026, 12, 6, 10), 250, 'water'),
    entry(local(2026, 12, 7), 250, 'tea', { deletedAt: '2026-12-07T12:00:00.000Z' }),
  ]
  const [tea, early, rainbow] = challengeProgress(entries, settings({ challenges: ['2026-12:tea-week'] }), '2026-12-14')
  assert.equal(tea.count, 5)
  assert.equal(tea.done, true)
  assert.equal(tea.claimed, true)
  assert.equal(early.count, 1)
  assert.equal(rainbow.count, 2)
})

test('steady counts goal days', () => {
  const january = challengeProgress(goalDays(2027, 1, [1, 2, 3]), settings({ goalMl: 2000 }), '2027-01-10')
  assert.equal(january.find((c) => c.id === 'steady')?.count, 3)
})
