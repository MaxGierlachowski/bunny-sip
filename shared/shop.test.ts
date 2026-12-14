import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BOX_COINS, BOX_POOL, ODDS, boxSources, closedBoxes, packCoins, paidBoxesAllowed, rollBox } from './shop.ts'
import type { StoreState } from './types.ts'

const store = (patch: Partial<StoreState> = {}): StoreState => ({
  plus: { active: false, until: null, plan: null, trial: false },
  coins: 0,
  boxesBought: 0,
  opened: [],
  items: [],
  ...patch,
})

test('odds add up to one and free users never get legendaries', () => {
  for (const odds of Object.values(ODDS)) assert.equal(Math.round((odds.normal + odds.epic + odds.legendary) * 1e9), 1e9)
  for (let i = 0; i < 200; i++) assert.notEqual(rollBox([], false).rarity, 'legendary')
})

test('a box picks by the odds and never a duplicate', () => {
  assert.equal(rollBox([], true, () => 0.1).rarity, 'normal')
  assert.equal(rollBox([], true, () => 0.7).rarity, 'epic')
  assert.equal(rollBox([], true, () => 0.95).rarity, 'legendary')
  const owned = BOX_POOL.epic.slice(1)
  assert.equal(rollBox(owned, true, () => 0.7).item, BOX_POOL.epic[0])
})

test('a box pays coins when the rarity is complete', () => {
  assert.deepEqual(rollBox(BOX_POOL.legendary, true, () => 0.95), { item: null, rarity: 'legendary', coins: BOX_COINS.legendary })
})

test('box sources come from purchases, the bonus path and challenges', () => {
  const s = { bonus: { '2026-12-07': 1, '2026-11-30': 0.6 }, challenges: ['2026-12:early-bird', '2026-12:tea-week'] }
  assert.deepEqual(boxSources(s, store({ boxesBought: 2 })), ['bought:1', 'bought:2', 'bonus:2026-12-07', 'challenge:2026-12:early-bird'])
  assert.deepEqual(closedBoxes(s, store({ boxesBought: 2, opened: ['bought:1', 'bonus:2026-12-07'] })), ['bought:2', 'challenge:2026-12:early-bird'])
})

test('Plus adds 20 percent to coin packs and Belgium gets no paid boxes', () => {
  assert.equal(packCoins(700, true), 840)
  assert.equal(packCoins(700, false), 700)
  assert.equal(paidBoxesAllowed('be'), false)
  assert.equal(paidBoxesAllowed('DE'), true)
  assert.equal(paidBoxesAllowed(null), true)
})
