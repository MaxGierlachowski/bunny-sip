// Local time matters here: run in a zone with DST. Node applies TZ changes at runtime.
process.env.TZ = 'Europe/Vienna'

import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  addDays, atLocalTime, calendarKey, dayKey, dayRange, daysBetween, dayTime, keysBetween, monthKeys, parseTime, weekday, weekKeys,
} from './day.ts'

const HOUR = 3_600_000

function withTz(tz: string, fn: () => void) {
  const before = process.env.TZ
  process.env.TZ = tz
  try {
    fn()
  } finally {
    process.env.TZ = before
  }
}

test('parseTime', () => {
  assert.equal(parseTime('00:00'), 0)
  assert.equal(parseTime('04:30'), 270)
  assert.equal(parseTime('23:59'), 1439)
})

test('dayKey: before the day start belongs to yesterday', () => {
  assert.equal(dayKey(new Date(2026, 11, 7, 1, 30), '04:00'), '2026-12-06')
  assert.equal(dayKey(new Date(2026, 11, 7, 3, 59, 59, 999), '04:00'), '2026-12-06')
  assert.equal(dayKey(new Date(2026, 11, 7, 4, 0), '04:00'), '2026-12-07')
  assert.equal(dayKey(new Date(2026, 11, 7, 23, 59), '04:00'), '2026-12-07')
})

test('dayKey with midnight day start is the calendar date', () => {
  assert.equal(dayKey(new Date(2026, 11, 7, 0, 0), '00:00'), '2026-12-07')
  assert.equal(dayKey(new Date(2026, 11, 6, 23, 59), '00:00'), '2026-12-06')
})

test('dayKey uses local time, not UTC', () => {
  // 23:30 UTC on Dec 6 is 00:30 on Dec 7 in Vienna
  assert.equal(dayKey(new Date('2026-12-06T23:30:00Z'), '00:00'), '2026-12-07')
  assert.equal(dayKey(new Date('2026-12-06T23:30:00Z'), '04:00'), '2026-12-06')
})

test('dayKey across month and year boundaries', () => {
  assert.equal(dayKey(new Date(2027, 0, 1, 2, 0), '04:00'), '2026-12-31')
  assert.equal(dayKey(new Date(2026, 2, 1, 3, 0), '04:00'), '2026-02-28')
  assert.equal(dayKey(new Date(2028, 2, 1, 3, 0), '04:00'), '2028-02-29')
})

test('dayRange spans the day start to the next day start', () => {
  const { start, end } = dayRange('2026-12-07', '04:00')
  assert.equal(start.getTime(), new Date(2026, 11, 7, 4).getTime())
  assert.equal(end.getTime(), new Date(2026, 11, 8, 4).getTime())
})

test('dayRange is 23 h and 25 h on DST change days', () => {
  const spring = dayRange('2026-03-29', '00:00')
  assert.equal(spring.end.getTime() - spring.start.getTime(), 23 * HOUR)
  const fall = dayRange('2026-10-25', '00:00')
  assert.equal(fall.end.getTime() - fall.start.getTime(), 25 * HOUR)
  // with a 04:00 start the clock change (02:00/03:00) falls inside the day before the key's calendar date
  const spring4 = dayRange('2026-03-28', '04:00')
  assert.equal(spring4.end.getTime() - spring4.start.getTime(), 23 * HOUR)
  const normal = dayRange('2026-03-29', '04:00')
  assert.equal(normal.end.getTime() - normal.start.getTime(), 24 * HOUR)
})

test('day start inside the spring DST gap moves forward and stays consistent', () => {
  // 02:30 does not exist on 2026-03-29 in Vienna, the day starts at 03:30 CEST
  const { start } = dayRange('2026-03-29', '02:30')
  assert.equal(start.toISOString(), '2026-03-29T01:30:00.000Z')
  const between = new Date('2026-03-29T01:15:00Z') // 03:15 CEST
  assert.equal(dayKey(between, '02:30'), '2026-03-28')
  assert.equal(dayKey(start, '02:30'), '2026-03-29')
})

test('day start inside the repeated fall hour uses its first occurrence', () => {
  const { start } = dayRange('2026-10-25', '02:30')
  assert.equal(start.toISOString(), '2026-10-25T00:30:00.000Z') // 02:30 CEST
  assert.equal(dayKey(new Date('2026-10-25T00:15:00Z'), '02:30'), '2026-10-24') // 02:15 CEST
  assert.equal(dayKey(new Date('2026-10-25T01:15:00Z'), '02:30'), '2026-10-25') // 02:15 CET, second pass
})

test('every instant lies in the range of its key, in several zones', () => {
  const zones = ['Europe/Vienna', 'America/New_York', 'America/Santiago', 'Australia/Lord_Howe', 'Asia/Kolkata', 'UTC']
  const windows = ['2026-03-25T00:00:00Z', '2026-04-01T00:00:00Z', '2026-09-03T00:00:00Z', '2026-10-01T00:00:00Z', '2026-10-22T00:00:00Z', '2026-12-29T00:00:00Z']
  for (const tz of zones) {
    withTz(tz, () => {
      for (const dayStart of ['00:00', '02:30', '04:00']) {
        for (const from of windows) {
          for (let t = Date.parse(from); t < Date.parse(from) + 10 * 24 * HOUR; t += 15 * 60_000) {
            const date = new Date(t)
            const key = dayKey(date, dayStart)
            const { start, end } = dayRange(key, dayStart)
            assert.ok(start <= date && date < end, `${tz} ${dayStart} ${date.toISOString()} -> ${key}`)
          }
        }
      }
    })
  }
})

test('midnight DST change (Santiago) keeps days contiguous', () => {
  withTz('America/Santiago', () => {
    // 2026-09-06 00:00 is skipped, clocks jump to 01:00
    const { start, end } = dayRange('2026-09-05', '00:00')
    assert.equal(calendarKey(end), '2026-09-06')
    assert.equal(end.getHours(), 1)
    assert.equal(end.getTime(), dayRange('2026-09-06', '00:00').start.getTime())
    assert.equal(end.getTime() - start.getTime(), 24 * HOUR)
    const short = dayRange('2026-09-06', '00:00')
    assert.equal(short.end.getTime() - short.start.getTime(), 23 * HOUR)
    assert.equal(dayKey(new Date(2026, 8, 6, 1, 0), '00:00'), '2026-09-06')
  })
})

test('dayTime puts times before the day start into the night after', () => {
  assert.equal(dayTime('2026-12-07', '07:00', '04:00').getTime(), new Date(2026, 11, 7, 7).getTime())
  assert.equal(dayTime('2026-12-07', '23:00', '04:00').getTime(), new Date(2026, 11, 7, 23).getTime())
  assert.equal(dayTime('2026-12-07', '01:00', '04:00').getTime(), new Date(2026, 11, 8, 1).getTime())
  assert.equal(dayTime('2026-12-31', '01:00', '04:00').getTime(), new Date(2027, 0, 1, 1).getTime())
})

test('atLocalTime and calendarKey round trip', () => {
  assert.equal(calendarKey(atLocalTime('2026-02-28', '23:59')), '2026-02-28')
  assert.equal(calendarKey(new Date(2026, 0, 5)), '2026-01-05')
})

test('addDays across months, years, leap days and DST', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addDays('2027-01-01', -1), '2026-12-31')
  assert.equal(addDays('2028-02-28', 1), '2028-02-29')
  assert.equal(addDays('2026-02-28', 1), '2026-03-01')
  assert.equal(addDays('2026-03-28', 1), '2026-03-29')
  assert.equal(addDays('2026-03-29', 1), '2026-03-30')
  assert.equal(addDays('2026-10-25', 1), '2026-10-26')
  assert.equal(addDays('2026-01-15', 365), '2027-01-15')
  assert.equal(addDays('2026-05-05', 0), '2026-05-05')
})

test('daysBetween and keysBetween', () => {
  assert.equal(daysBetween('2026-03-28', '2026-03-31'), 3)
  assert.equal(daysBetween('2026-03-31', '2026-03-28'), -3)
  assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1)
  assert.deepEqual(keysBetween('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
  assert.deepEqual(keysBetween('2026-01-02', '2026-01-02'), ['2026-01-02'])
  assert.deepEqual(keysBetween('2026-01-03', '2026-01-02'), [])
})

test('weekKeys is Monday based', () => {
  assert.equal(weekday('2026-12-07'), 0) // Monday
  assert.equal(weekday('2026-12-13'), 6) // Sunday
  const week = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']
  assert.deepEqual(weekKeys('2026-12-07'), week)
  assert.deepEqual(weekKeys('2026-12-10'), week)
  assert.deepEqual(weekKeys('2026-12-13'), week)
  assert.deepEqual(weekKeys('2027-01-01'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
  assert.equal(weekKeys('2026-03-29')[0], '2026-03-23')
})

test('monthKeys has every day of the month', () => {
  assert.equal(monthKeys('2026-02-14').length, 28)
  assert.equal(monthKeys('2028-02-01').length, 29)
  assert.equal(monthKeys('2026-12-31').length, 31)
  assert.equal(monthKeys('2026-04-30').length, 30)
  assert.equal(monthKeys('2026-12-07')[0], '2026-12-01')
  assert.equal(monthKeys('2026-12-07').at(-1), '2026-12-31')
})
