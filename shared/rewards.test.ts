process.env.TZ = 'Europe/Vienna'

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BONUS_STATIONS, EPIC_OUTFITS, PATH_DAYS, SHOP, STATIONS, bonusCoinsFor, canBuy, coinsFor, inShop, rarityOf, rewards, weekPath } from './rewards.ts'
import { entry, goalDays, local, settings } from './fixtures.ts'

const s = settings({ goalMl: 2000 })
// 2026-12-07 is a Monday.
const MONDAY = '2026-12-07'

test('stations are ordered and end with the chest', () => {
  assert.deepEqual(STATIONS.map((st) => st.at), [...STATIONS.map((st) => st.at)].sort((a, b) => a - b))
  assert.equal(STATIONS.at(-1)?.kind, 'chest')
  assert.equal(STATIONS.at(-1)?.at, PATH_DAYS)
  assert.equal(coinsFor(PATH_DAYS), 130)
  assert.equal(coinsFor(0), 0)
  assert.equal(coinsFor(0.5), 5)
  assert.equal(coinsFor(1), 15)
})

test('a day counts at most one daily goal', () => {
  const path = weekPath([entry(local(2026, 12, 7), 5000)], s, MONDAY)
  assert.equal(path.walked, 1)
  assert.equal(path.weekMl, 5000)
  assert.equal(path.coins, 15)
  assert.equal(path.daysLeft, 7)
})

test('partial days add up and the week ends on Sunday', () => {
  const entries = [entry(local(2026, 12, 7), 1000), entry(local(2026, 12, 8), 2000), entry(local(2026, 12, 14), 2000)]
  const path = weekPath(entries, s, '2026-12-09')
  assert.equal(path.weekKey, MONDAY)
  assert.equal(path.walked, 1.5)
  assert.equal(path.progress, 1.5 / PATH_DAYS)
  assert.equal(path.daysLeft, 5)
  assert.equal(weekPath(entries, s, '2026-12-13').daysLeft, 1)
  assert.equal(weekPath(entries, s, '2026-12-14').walked, 1)
})

test('six goal days complete the week, a seventh adds nothing', () => {
  const six = weekPath(goalDays(2026, 12, [7, 8, 9, 10, 11, 12]), s, MONDAY)
  assert.equal(six.complete, true)
  assert.equal(six.progress, 1)
  const seven = weekPath(goalDays(2026, 12, [7, 8, 9, 10, 11, 12, 13]), s, MONDAY)
  assert.equal(seven.walked, PATH_DAYS)
  assert.equal(seven.coins, 130)
})

test('float noise does not stop the bunny short of a station', () => {
  // 0.7 + 0.1 + 0.1 + 0.1 is 0.9999999999999999 in floating point.
  const days = [2100, 300, 300, 300].map((ml, i) => entry(local(2026, 12, 7 + i), ml))
  assert.equal(weekPath(days, settings({ goalMl: 3000 }), MONDAY).walked, 1)
})

test('rewards add up every week and hand out epics in order', () => {
  const entries = [...goalDays(2026, 11, [2, 3, 4, 5, 6, 7]), ...goalDays(2026, 11, [9, 10, 11, 12, 13, 14]), ...goalDays(2026, 11, [16])]
  const r = rewards(entries, s)
  assert.equal(r.completedWeeks, 2)
  assert.deepEqual(r.epics, EPIC_OUTFITS.slice(0, 2))
  assert.equal(r.earned, 130 + 130 + 15)
  assert.equal(r.balance, r.earned)
})

test('purchases are spent from the balance and never twice', () => {
  const entries = goalDays(2026, 11, [2, 3, 4, 5, 6, 7])
  const owner = settings({ goalMl: 2000, wardrobe: ['party-hat'] })
  const r = rewards(entries, owner)
  assert.equal(r.spent, 120)
  assert.equal(r.balance, 10)
  assert.equal(canBuy('party-hat', owner, r.balance), false, 'already owned')
  assert.equal(canBuy('sunglasses', owner, r.balance), false, 'too expensive')
  assert.equal(canBuy('party-hat', s, 120), true)
  assert.equal(canBuy('nope', s, 1000), false)
})

test('the balance never drops below zero', () => {
  const owner = settings({ goalMl: 2000, wardrobe: ['cocoa'] })
  assert.equal(rewards([], owner).balance, 0)
})

test('every shop item has a positive price and a unique id', () => {
  assert.equal(new Set(SHOP.map((i) => i.id)).size, SHOP.length)
  assert.ok(SHOP.every((i) => i.price > 0))
})

test('the whole catalogue takes at least half a year of perfect weeks', () => {
  const total = SHOP.filter((i) => !i.plus && !i.season).reduce((sum, i) => sum + i.price, 0)
  assert.ok(total >= 26 * coinsFor(PATH_DAYS), `catalogue ${total}`)
  assert.ok(SHOP.filter((i) => i.kind === 'scene').every((i) => i.price >= coinsFor(PATH_DAYS) * 2), 'a scene takes weeks')
})

test('the seventh goal walks the bonus section', () => {
  const seven = weekPath(goalDays(2026, 12, [7, 8, 9, 10, 11, 12, 13]), s, MONDAY)
  assert.equal(seven.walked, PATH_DAYS)
  assert.equal(seven.bonus, 1)
  assert.equal(weekPath(goalDays(2026, 12, [7, 8, 9, 10, 11, 12]), s, MONDAY).bonus, 0)
  assert.equal(BONUS_STATIONS.at(-1)?.kind, 'box')
  assert.equal(bonusCoinsFor(1), 60)
  assert.equal(bonusCoinsFor(0.5), 35)
  const partial = [...goalDays(2026, 12, [7, 8, 9, 10, 11, 12]), entry(local(2026, 12, 13), 1200)]
  assert.equal(weekPath(partial, s, MONDAY).bonus, 0.6)
})

test('bonus walks, challenges and the server add to the balance', () => {
  const owner = settings({ goalMl: 2000, bonus: { '2026-12-07': 1 }, challenges: ['2026-12:rainbow', '2026-12:tea-week'] })
  const store = { plus: { active: true, until: null, plan: 'yearly' as const, trial: false }, coins: 250, boxesBought: 0, opened: [], items: ['bee'] }
  const r = rewards([], owner, undefined, store)
  assert.equal(r.earned, 60 + 100)
  assert.equal(r.balance, 60 + 100 + 250)
  assert.deepEqual(r.won, ['bee', 'dragon'])
})

test('legendaries need Plus and Christmas items the season', () => {
  assert.equal(rarityOf('dragon'), 'legendary')
  assert.equal(rarityOf('unicorn'), 'epic')
  assert.equal(rarityOf('scarf'), 'normal')
  assert.equal(inShop('star-crown'), false)
  assert.equal(inShop('star-crown', { plus: true }), true)
  assert.equal(inShop('santa-hat', { dayKey: '2026-12-14' }), true)
  assert.equal(inShop('santa-hat', { dayKey: '2027-02-01' }), false)
  assert.equal(canBuy('star-crown', s, 1000, { plus: true }), true)
  assert.equal(canBuy('star-crown', s, 1000, { plus: true, won: ['star-crown'] }), false)
})
