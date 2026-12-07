import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatVolume, fromDisplay, mlToOz, ozToMl, snapVolume, stepVolume, toDisplay, volumeStep } from './units.ts'

test('ml and oz convert both ways', () => {
  assert.equal(ozToMl(1), 30)
  assert.equal(ozToMl(8), 237)
  assert.ok(Math.abs(mlToOz(29.5735) - 1) < 1e-9)
  assert.equal(toDisplay(250, 'oz'), 8)
  assert.equal(toDisplay(249.6, 'ml'), 250)
  assert.equal(fromDisplay(8, 'oz'), 237)
  assert.equal(fromDisplay(250.4, 'ml'), 250)
})

test('formatVolume uses ml below a litre and litres with one decimal above', () => {
  assert.equal(formatVolume(0, 'ml'), '0 ml')
  assert.equal(formatVolume(250, 'ml'), '250 ml')
  assert.equal(formatVolume(999, 'ml'), '999 ml')
  assert.equal(formatVolume(999.6, 'ml'), '1 l')
  assert.equal(formatVolume(1000, 'ml'), '1 l')
  assert.equal(formatVolume(1200, 'ml'), '1.2 l')
  assert.equal(formatVolume(1950, 'ml'), '2 l')
  assert.equal(formatVolume(2345, 'ml'), '2.3 l')
  assert.equal(formatVolume(2345, 'ml', 'de'), '2,3 l')
  assert.equal(formatVolume(-250, 'ml'), '-250 ml')
})

test('formatVolume in oz rounds to whole ounces', () => {
  assert.equal(formatVolume(250, 'oz'), '8 oz')
  assert.equal(formatVolume(2000, 'oz'), '68 oz')
  assert.equal(formatVolume(0, 'oz'), '0 oz')
})

test('snapVolume rounds onto the unit grid', () => {
  assert.equal(volumeStep('ml'), 50)
  assert.equal(volumeStep('oz'), 1)
  assert.equal(snapVolume(330, 'ml'), 350)
  assert.equal(snapVolume(320, 'ml'), 300)
  assert.equal(snapVolume(250, 'oz'), 237)
})

test('stepVolume moves onto the grid and never below zero', () => {
  assert.equal(stepVolume(250, 'ml', 1), 300)
  assert.equal(stepVolume(250, 'ml', -1), 200)
  assert.equal(stepVolume(330, 'ml', 1), 350)
  assert.equal(stepVolume(330, 'ml', -1), 300)
  assert.equal(stepVolume(30, 'ml', -1), 0)
  assert.equal(stepVolume(0, 'ml', -1), 0)
})

test('stepVolume in oz is not stuck on rounded ml values', () => {
  assert.equal(stepVolume(237, 'oz', 1), ozToMl(9))
  assert.equal(stepVolume(237, 'oz', -1), ozToMl(7))
  assert.equal(stepVolume(30, 'oz', -1), 0)
  assert.equal(stepVolume(250, 'oz', 1), ozToMl(9))
  assert.equal(stepVolume(250, 'oz', -1), ozToMl(8))
})
