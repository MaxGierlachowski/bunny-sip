import assert from 'node:assert/strict'
import { test } from 'node:test'
import { effectiveMl, progress } from './hydration.ts'

test('effectiveMl weights drinks by hydration factor', () => {
  assert.equal(effectiveMl([{ amountMl: 250 }, { amountMl: 200, hydrationFactor: 0.8 }]), 410)
})

test('progress is clamped', () => {
  assert.equal(progress(3000, 2000), 1)
  assert.equal(progress(500, 2000), 0.25)
  assert.equal(progress(100, 0), 0)
})
