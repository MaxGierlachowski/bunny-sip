process.env.TZ = 'Europe/Vienna'

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { entry, local, settings } from './fixtures.ts'
import { REMINDER_COPY_COUNT, daySlots, planReminders, reminderCopy } from './reminders.ts'
import type { Settings } from './types.ts'

function on(patch: Partial<Settings['reminders']> = {}, rest: Partial<Settings> = {}): Settings {
  return settings({ reminders: { enabled: true, intervalMin: 180, smart: true, ...patch }, ...rest })
}

const hhmm = (dates: Date[]) => dates.map((d) => `${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)

test('disabled reminders plan nothing', () => {
  assert.deepEqual(planReminders(settings(), [], local(2026, 12, 7, 6)), [])
})

test('slots every interval after wake, strictly before sleep', () => {
  assert.deepEqual(hhmm(daySlots(on(), '2026-12-07')), ['7 10:00', '7 13:00', '7 16:00', '7 19:00', '7 22:00'])
  assert.deepEqual(hhmm(daySlots(on({ intervalMin: 180 }, { sleep: '22:00' }), '2026-12-07')), ['7 10:00', '7 13:00', '7 16:00', '7 19:00'])
})

test('at most 6 per day: short intervals spread over the window', () => {
  const slots = daySlots(on({ intervalMin: 60 }), '2026-12-07')
  assert.equal(slots.length, 6)
  assert.deepEqual(hhmm(slots), ['7 09:20', '7 11:40', '7 14:00', '7 16:20', '7 18:40', '7 21:00'])
  const short = daySlots(on({ intervalMin: 60 }, { wake: '09:00', sleep: '13:00' }), '2026-12-07')
  assert.deepEqual(hhmm(short), ['7 10:00', '7 11:00', '7 12:00'])
})

test('a sleep time after midnight belongs to the same day', () => {
  const owl = on({ intervalMin: 180 }, { wake: '12:00', sleep: '02:00' })
  assert.deepEqual(hhmm(daySlots(owl, '2026-12-07')), ['7 15:00', '7 18:00', '7 21:00', '8 00:00'])
})

test('a broken window (sleep before wake) has no slots', () => {
  assert.deepEqual(daySlots(on({}, { wake: '12:00', sleep: '10:00' }), '2026-12-07'), [])
})

test('planReminders covers today and tomorrow from now on', () => {
  const plan = planReminders(on(), [], local(2026, 12, 7, 14))
  assert.deepEqual(hhmm(plan), ['7 16:00', '7 19:00', '7 22:00', '8 10:00', '8 13:00', '8 16:00', '8 19:00', '8 22:00'])
  assert.equal(planReminders(on(), [], local(2026, 12, 7, 14), 1).length, 3)
  assert.equal(planReminders(on(), [], local(2026, 12, 7, 14), 0).length, 0)
})

test('planReminders after midnight but before day start still plans the current day', () => {
  const plan = planReminders(on(), [], local(2026, 12, 8, 2))
  assert.deepEqual(hhmm(plan), ['8 10:00', '8 13:00', '8 16:00', '8 19:00', '8 22:00'])
})

test('smart: skips slots within half an interval after the latest log', () => {
  const now = local(2026, 12, 7, 12, 30)
  const plan = planReminders(on(), [entry(local(2026, 12, 7, 12, 30))], now, 1)
  assert.deepEqual(hhmm(plan), ['7 16:00', '7 19:00', '7 22:00'])
  const justOutside = planReminders(on(), [entry(local(2026, 12, 7, 11, 29))], local(2026, 12, 7, 11, 30), 1)
  assert.deepEqual(hhmm(justOutside), ['7 13:00', '7 16:00', '7 19:00', '7 22:00'])
  const inside = planReminders(on(), [entry(local(2026, 12, 7, 11, 31))], local(2026, 12, 7, 11, 31), 1)
  assert.deepEqual(hhmm(inside), ['7 16:00', '7 19:00', '7 22:00'])
})

test('smart: deleted entries do not count as the latest log', () => {
  const gone = entry(local(2026, 12, 7, 12, 30), 250, 'water', { deletedAt: '2026-12-07T11:31:00Z' })
  assert.equal(planReminders(on(), [gone], local(2026, 12, 7, 12, 30), 1).length, 4)
})

test('smart: no more reminders once the day goal is reached, tomorrow continues', () => {
  const plan = planReminders(on(), [entry(local(2026, 12, 7, 9), 2000)], local(2026, 12, 7, 9, 5))
  assert.deepEqual(hhmm(plan), ['8 10:00', '8 13:00', '8 16:00', '8 19:00', '8 22:00'])
})

test('without smart mode logs and goals are ignored', () => {
  const plan = planReminders(on({ smart: false }), [entry(local(2026, 12, 7, 12, 30), 3000)], local(2026, 12, 7, 12, 30), 1)
  assert.deepEqual(hhmm(plan), ['7 13:00', '7 16:00', '7 19:00', '7 22:00'])
})

test('reminders keep local clock times across the DST change', () => {
  const plan = planReminders(on(), [], local(2026, 3, 28, 20), 2)
  assert.deepEqual(hhmm(plan), ['28 22:00', '29 10:00', '29 13:00', '29 16:00', '29 19:00', '29 22:00'])
})

test('reminderCopy rotates friendly messages with the bunny name', () => {
  assert.equal(REMINDER_COPY_COUNT, 10)
  assert.equal(reminderCopy(0, 'de', 'Hops'), 'Hops hätte Lust auf einen Schluck mit dir 💧')
  assert.equal(reminderCopy(0, 'en', 'Hops'), 'Hops is thirsty for a sip with you 💧')
  assert.equal(reminderCopy(10, 'en', 'Hops'), reminderCopy(0, 'en', 'Hops'))
  assert.equal(reminderCopy(-1, 'en', 'Hops'), reminderCopy(9, 'en', 'Hops'))
  const all = Array.from({ length: 10 }, (_, i) => reminderCopy(i, 'de', 'Mimi'))
  assert.equal(new Set(all).size, 10)
  assert.ok(all.every((m) => !m.includes('{name}')))
  assert.ok(Array.from({ length: 10 }, (_, i) => reminderCopy(i, 'en', 'Mimi')).some((m) => m.includes('Mimi')))
})
