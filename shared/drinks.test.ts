import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DRINK_LIST, DRINKS, drinkInfo, drinkLabel, effectiveMl } from './drinks.ts'
import { DRINK_IDS } from './types.ts'

test('catalog covers every drink id in order', () => {
  assert.deepEqual(DRINK_LIST.map((d) => d.id), [...DRINK_IDS])
  for (const id of DRINK_IDS) {
    const d = DRINKS[id]
    assert.equal(d.id, id)
    assert.match(d.color, /^#[0-9A-F]{6}$/i)
    assert.ok(d.icon.length > 0)
    assert.ok(d.defaultMl > 0 && Number.isInteger(d.defaultMl))
    assert.ok(d.label.de && d.label.en)
  }
})

test('hydration factors follow the plan', () => {
  const factors = Object.fromEntries(DRINK_LIST.map((d) => [d.id, d.factor]))
  assert.deepEqual(factors, {
    water: 1, sparkling: 1, tea: 1, coffee: 1, milk: 1.2, juice: 1, soda: 1, smoothie: 0.9, soup: 0.9, sports: 1.1, other: 1,
  })
})

test('labels in both languages', () => {
  assert.equal(drinkLabel('water', 'de'), 'Wasser')
  assert.equal(drinkLabel('water', 'en'), 'Water')
  assert.equal(drinkLabel('sports', 'de'), 'Sportgetränk')
})

test('unknown drink ids fall back to other', () => {
  assert.equal(drinkInfo('kombucha').id, 'other')
  assert.equal(drinkLabel('kombucha', 'en'), 'Other')
})

test('effectiveMl weights by factor and rounds to whole ml', () => {
  assert.equal(effectiveMl({ drink: 'water', amountMl: 250 }), 250)
  assert.equal(effectiveMl({ drink: 'milk', amountMl: 250 }), 300)
  assert.equal(effectiveMl({ drink: 'sports', amountMl: 333 }), 366)
  assert.equal(effectiveMl({ drink: 'soup', amountMl: 0 }), 0)
})
