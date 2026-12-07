import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as shared from './index.ts'

test('index re-exports every module', () => {
  for (const name of [
    'DRINK_IDS', 'DRINKS', 'drinkLabel', 'effectiveMl', 'formatVolume', 'recommendGoal', 'defaultSettings', 'dayKey', 'weekKeys',
    'todayStats', 'streak', 'evaluateAchievements', 'mergeEntries', 'newEntry', 'planReminders', 'reminderCopy', 'entriesToCsv',
  ]) {
    assert.ok(name in shared, name)
  }
})
