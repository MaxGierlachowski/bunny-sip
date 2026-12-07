process.env.TZ = 'Europe/Vienna'

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { entry, goalDays, local, settings } from './fixtures.ts'
import {
  activeEntries, averagePerDay, bunnyStatus, entriesForDay, favouriteDrink, goalDayKeys, goalHitRate, paceMl, progress, streak,
  todayStats, totalsByDay, trackedDays, weekSummary,
} from './stats.ts'

const s = settings()
const deleted = { deletedAt: '2026-12-01T00:00:00.000Z' }

test('progress is clamped', () => {
  assert.equal(progress(3000, 2000), 1)
  assert.equal(progress(500, 2000), 0.25)
  assert.equal(progress(-5, 2000), 0)
  assert.equal(progress(100, 0), 0)
})

test('totalsByDay sums effective ml per day, honouring day start and tombstones', () => {
  const entries = [
    entry(local(2026, 12, 7, 9), 250),
    entry(local(2026, 12, 7, 18), 250, 'milk'),
    entry(local(2026, 12, 8, 1, 30), 500), // night owl: still Dec 7
    entry(local(2026, 12, 8, 4), 200), // new day
    entry(local(2026, 12, 8, 10), 999, 'water', deleted),
  ]
  assert.deepEqual([...totalsByDay(entries, '04:00')].sort(), [['2026-12-07', 1050], ['2026-12-08', 200]])
  assert.deepEqual([...totalsByDay(entries, '00:00')].sort(), [['2026-12-07', 550], ['2026-12-08', 700]])
  assert.equal(totalsByDay([], '04:00').size, 0)
  assert.equal(activeEntries(entries).length, 4)
})

test('entriesForDay returns active entries sorted by time', () => {
  const late = entry(local(2026, 12, 8, 2))
  const early = entry(local(2026, 12, 7, 8))
  const gone = entry(local(2026, 12, 7, 9), 250, 'water', deleted)
  const other = entry(local(2026, 12, 8, 8))
  assert.deepEqual(entriesForDay([late, other, gone, early], '2026-12-07', '04:00'), [early, late])
})

test('paceMl is linear between wake and sleep', () => {
  assert.equal(paceMl(s, local(2026, 12, 7, 5)), 0)
  assert.equal(paceMl(s, local(2026, 12, 7, 7)), 0)
  assert.equal(paceMl(s, local(2026, 12, 7, 15)), 1000)
  assert.equal(paceMl(s, local(2026, 12, 7, 23)), 2000)
  assert.equal(paceMl(s, local(2026, 12, 8, 1)), 2000) // after sleep, before the next day starts
})

test('paceMl with a sleep time after midnight', () => {
  const owl = settings({ wake: '10:00', sleep: '02:00' })
  assert.equal(paceMl(owl, local(2026, 12, 7, 18)), 1000)
  assert.equal(paceMl(owl, local(2026, 12, 8, 1)), 1875)
  assert.equal(paceMl(owl, local(2026, 12, 8, 3)), 2000)
})

test('todayStats: sleepy in the morning before the first sip', () => {
  const early = todayStats([], s, local(2026, 12, 7, 6))
  assert.deepEqual(early, { dayKey: '2026-12-07', drankMl: 0, goalMl: 2000, remainingMl: 2000, progress: 0, paceMl: 0, status: 'sleepy' })
  assert.equal(todayStats([], s, local(2026, 12, 7, 8, 59)).status, 'sleepy')
  assert.equal(todayStats([], s, local(2026, 12, 7, 9, 1)).status, 'happy') // pace 252, not 300 behind yet
  assert.equal(todayStats([], s, local(2026, 12, 7, 10)).status, 'thirsty')
})

test('todayStats: a sip wakes the bunny up', () => {
  const now = local(2026, 12, 7, 7, 30)
  assert.equal(todayStats([entry(local(2026, 12, 7, 7, 15), 100)], s, now).status, 'happy')
  assert.equal(todayStats([entry(local(2026, 12, 7, 5), 100)], s, local(2026, 12, 7, 6)).status, 'happy')
})

test('todayStats: thirsty only when more than 300 ml behind pace', () => {
  const now = local(2026, 12, 7, 15) // pace 1000
  assert.equal(todayStats([entry(local(2026, 12, 7, 9), 700)], s, now).status, 'happy')
  assert.equal(todayStats([entry(local(2026, 12, 7, 9), 699)], s, now).status, 'thirsty')
  assert.equal(todayStats([entry(local(2026, 12, 7, 9), 1500)], s, now).status, 'happy')
})

test('todayStats: celebrating at the goal, remaining never negative', () => {
  const t = todayStats([entry(local(2026, 12, 7, 9), 1500), entry(local(2026, 12, 7, 10), 1000)], s, local(2026, 12, 7, 11))
  assert.equal(t.drankMl, 2500)
  assert.equal(t.remainingMl, 0)
  assert.equal(t.progress, 1)
  assert.equal(t.status, 'celebrating')
})

test('todayStats after midnight still shows the evening before', () => {
  const entries = [entry(local(2026, 12, 7, 20), 1200, 'milk'), entry(local(2026, 12, 7, 2), 500)]
  const t = todayStats(entries, s, local(2026, 12, 8, 1, 30))
  assert.equal(t.dayKey, '2026-12-07')
  assert.equal(t.drankMl, 1440)
  assert.equal(t.paceMl, 2000)
  assert.equal(t.status, 'thirsty')
})

test('todayStats ignores tombstones', () => {
  const t = todayStats([entry(local(2026, 12, 7, 9), 2000, 'water', deleted)], s, local(2026, 12, 7, 8))
  assert.equal(t.drankMl, 0)
  assert.equal(t.status, 'sleepy')
})

test('bunnyStatus never celebrates a zero goal', () => {
  assert.equal(bunnyStatus(0, 0, 0, false), 'happy')
})

test('streak: empty data', () => {
  assert.deepEqual(streak([], s, local(2026, 12, 7)), { current: 0, best: 0, freezesAvailable: 0, frozenDays: [] })
})

test('streak: today not reached yet does not break it, reaching it counts', () => {
  const entries = goalDays(2026, 12, [4, 5, 6])
  assert.equal(streak(entries, s, local(2026, 12, 7, 9)).current, 3)
  const withToday = [...entries, entry(local(2026, 12, 7, 9), 2000)]
  assert.equal(streak(withToday, s, local(2026, 12, 7, 10)).current, 4)
  assert.equal(streak([...entries, entry(local(2026, 12, 7, 9), 1999)], s, local(2026, 12, 7, 10)).current, 3)
})

test('streak: a missed day without freezes resets it, best remains', () => {
  const r = streak(goalDays(2026, 12, [1, 2, 3, 5]), s, local(2026, 12, 7))
  assert.deepEqual(r, { current: 0, best: 3, freezesAvailable: 0, frozenDays: [] })
  assert.equal(streak(goalDays(2026, 12, [1, 2, 3, 5, 6, 7]), s, local(2026, 12, 7)).current, 3)
})

test('streak: 7 goal days earn a freeze that saves the next missed day', () => {
  const entries = goalDays(2026, 11, [1, 2, 3, 4, 5, 6, 7, 9, 10])
  assert.deepEqual(streak(entries.slice(0, 7), s, local(2026, 11, 7)), { current: 7, best: 7, freezesAvailable: 1, frozenDays: [] })
  assert.deepEqual(streak(entries, s, local(2026, 11, 10)), { current: 9, best: 9, freezesAvailable: 0, frozenDays: ['2026-11-08'] })
})

test('streak: frozen yesterday keeps the streak while today is still open', () => {
  const r = streak(goalDays(2026, 11, [1, 2, 3, 4, 5, 6, 7]), s, local(2026, 11, 9, 8))
  assert.deepEqual(r, { current: 7, best: 7, freezesAvailable: 0, frozenDays: ['2026-11-08'] })
})

test('streak: at most two freezes are stored, each consecutive missed day uses one', () => {
  const days = Array.from({ length: 21 }, (_, i) => i + 1)
  const entries = goalDays(2026, 11, days)
  assert.equal(streak(entries, s, local(2026, 11, 14)).freezesAvailable, 2)
  assert.equal(streak(entries, s, local(2026, 11, 21)).freezesAvailable, 2)
  assert.deepEqual(streak(entries, s, local(2026, 11, 24)), {
    current: 21, best: 21, freezesAvailable: 0, frozenDays: ['2026-11-22', '2026-11-23'],
  })
  assert.deepEqual(streak(entries, s, local(2026, 11, 25)), {
    current: 0, best: 21, freezesAvailable: 0, frozenDays: ['2026-11-22', '2026-11-23'],
  })
})

test('streak: a missed day restarts the count towards the next freeze', () => {
  const entries = goalDays(2026, 11, [1, 2, 3, 4, 5, 6, 7, /* 8 frozen */ 9, 10, 11, 12, 13, 14])
  assert.deepEqual(streak(entries, s, local(2026, 11, 14)), { current: 13, best: 13, freezesAvailable: 0, frozenDays: ['2026-11-08'] })
  const more = [...entries, ...goalDays(2026, 11, [15])]
  assert.equal(streak(more, s, local(2026, 11, 15)).freezesAvailable, 1)
})

test('streak: works across month and year boundaries and DST', () => {
  const entries = [...goalDays(2026, 12, [28, 29, 30, 31]), ...goalDays(2027, 1, [1, 2])]
  assert.equal(streak(entries, s, local(2027, 1, 2)).current, 6)
  const dst = goalDays(2026, 3, [27, 28, 29, 30])
  assert.equal(streak(dst, s, local(2026, 3, 30)).current, 4)
  const fall = goalDays(2026, 10, [24, 25, 26])
  assert.equal(streak(fall, s, local(2026, 10, 26)).current, 3)
})

test('streak: night drinks count for the day before, tombstones and future entries are ignored', () => {
  const entries = [
    entry(local(2026, 12, 5, 12), 1000),
    entry(local(2026, 12, 6, 2), 1000), // Dec 5 after midnight
    entry(local(2026, 12, 6, 12), 2000, 'water', deleted),
    entry(local(2026, 12, 9, 12), 2000), // future
  ]
  assert.deepEqual(streak(entries, s, local(2026, 12, 6, 12)), { current: 1, best: 1, freezesAvailable: 0, frozenDays: [] })
  assert.equal(streak(entries, s, local(2026, 12, 7, 12)).current, 0)
})

test('streak: several goal entries on one day count once', () => {
  const entries = [entry(local(2026, 12, 6, 9), 1000), entry(local(2026, 12, 6, 15), 1000), entry(local(2026, 12, 6, 18), 1000)]
  assert.equal(streak(entries, s, local(2026, 12, 6, 20)).current, 1)
})

test('goalDayKeys lists reached days in order', () => {
  const entries = [...goalDays(2026, 12, [3, 1]), entry(local(2026, 12, 2), 500)]
  assert.deepEqual(goalDayKeys(entries, s), ['2026-12-01', '2026-12-03'])
})

test('weekSummary covers Monday to Sunday', () => {
  const entries = [entry(local(2026, 12, 7, 9), 2100), entry(local(2026, 12, 9, 9), 700), entry(local(2026, 12, 14, 9), 5000)]
  const w = weekSummary(entries, s, '2026-12-10')
  assert.deepEqual(w.days.map((d) => d.key), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'])
  assert.deepEqual(w.days[0], { key: '2026-12-07', ml: 2100, reached: true })
  assert.deepEqual(w.days[1], { key: '2026-12-08', ml: 0, reached: false })
  assert.equal(w.totalMl, 2800)
  assert.equal(w.averageMl, 400)
  assert.equal(w.goalDays, 1)
  assert.equal(weekSummary([], s, '2026-12-10').averageMl, 0)
})

test('averagePerDay and goalHitRate over tracked days, gaps count as zero', () => {
  const entries = [entry(local(2026, 12, 1), 2000), entry(local(2026, 12, 3), 1000), entry(local(2026, 12, 4), 3000)]
  assert.deepEqual(trackedDays(entries, '04:00'), ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
  assert.equal(averagePerDay(entries, '04:00'), 1500)
  assert.equal(goalHitRate(entries, s), 0.5)
  assert.equal(averagePerDay(entries, '04:00', ['2026-12-03', '2026-12-04']), 2000)
  assert.equal(goalHitRate(entries, s, ['2026-12-04']), 1)
})

test('averagePerDay and goalHitRate without data are 0', () => {
  assert.equal(averagePerDay([], '04:00'), 0)
  assert.equal(goalHitRate([], s), 0)
  assert.equal(averagePerDay([], '04:00', []), 0)
  assert.deepEqual(trackedDays([], '04:00'), [])
})

test('favouriteDrink by count, then volume, then catalog order', () => {
  const at = local(2026, 12, 7)
  assert.equal(favouriteDrink([]), null)
  assert.equal(favouriteDrink([entry(at, 200, 'tea'), entry(at, 200, 'tea'), entry(at, 900, 'water')]), 'tea')
  assert.equal(favouriteDrink([entry(at, 200, 'tea'), entry(at, 300, 'coffee')]), 'coffee')
  assert.equal(favouriteDrink([entry(at, 250, 'coffee'), entry(at, 250, 'water')]), 'water')
  assert.equal(favouriteDrink([entry(at, 250, 'soda', deleted), entry(at, 100, 'juice')]), 'juice')
})
