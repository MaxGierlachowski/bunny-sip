/** Pure reminder planner (PLAN 2.1.6) and the friendly rotating copy. The app schedules the result as local notifications. */
import type { DrinkEntry, Lang, Settings } from './types.ts'
import { addDays, dayKey, dayTime } from './day.ts'
import { activeEntries, totalsByDay } from './stats.ts'

export const MAX_REMINDERS_PER_DAY = 6

const MINUTE = 60_000

/**
 * Reminder times inside wake..sleep, every intervalMin after wake time, for today and the next days.
 * When more than 6 would fit, the gap widens (to whole 5 minutes) so 6 spread over the day.
 * Smart mode skips slots within half an interval after the latest log and days whose goal is reached.
 */
export function planReminders(settings: Settings, entries: DrinkEntry[], now: Date, days = 2): Date[] {
  const { enabled, intervalMin, smart } = settings.reminders
  if (!enabled) return []
  const today = dayKey(now, settings.dayStart)
  const totals = totalsByDay(entries, settings.dayStart)
  const lastLog = activeEntries(entries).reduce((max, e) => Math.max(max, Date.parse(e.loggedAt)), -Infinity)
  const result: Date[] = []
  for (let i = 0; i < days; i++) {
    const key = addDays(today, i)
    if (smart && (totals.get(key) ?? 0) >= settings.goalMl) continue
    for (const slot of daySlots(settings, key)) {
      const sinceLog = slot.getTime() - lastLog
      if (slot <= now) continue
      if (smart && sinceLog >= 0 && sinceLog < (intervalMin * MINUTE) / 2) continue
      result.push(slot)
    }
  }
  return result
}

/** All reminder slots of a day before skipping: wake + n * gap, strictly before sleep, at most 6. */
export function daySlots(settings: Settings, key: string): Date[] {
  const wake = dayTime(key, settings.wake, settings.dayStart).getTime()
  const sleep = dayTime(key, settings.sleep, settings.dayStart).getTime()
  const spread = Math.ceil((sleep - wake) / (MAX_REMINDERS_PER_DAY + 1) / (5 * MINUTE)) * 5 * MINUTE
  const gap = Math.max(settings.reminders.intervalMin * MINUTE, spread)
  const slots: Date[] = []
  for (let t = wake + gap; t < sleep && slots.length < MAX_REMINDERS_PER_DAY; t += gap) slots.push(new Date(t))
  return slots
}

const COPY: Record<Lang, string[]> = {
  de: [
    '{name} hätte Lust auf einen Schluck mit dir 💧',
    '{name} hoppelt vorbei: Zeit für ein Glas Wasser?',
    'Ein kleiner Schluck, ein großes Hasenlächeln 🐰',
    '{name} hat dir ein Glas hingestellt 🥛',
    'Kurze Trinkpause? {name} macht mit!',
    '{name} wackelt mit den Ohren: Schlückchen?',
    'Dein Glas steht bereit, wann immer du magst 💙',
    '{name} sagt: Wasser macht das Fell flauschig ✨',
    'Zeit für eine kleine Erfrischung mit {name}',
    '{name} freut sich über jeden Schluck 💧',
  ],
  en: [
    '{name} is thirsty for a sip with you 💧',
    '{name} hops by: time for a glass of water?',
    'A little sip, a big bunny smile 🐰',
    '{name} poured you a glass 🥛',
    'Quick sip break? {name} will join you!',
    '{name} wiggles their ears: sip time?',
    'Your glass is ready whenever you are 💙',
    '{name} says: water keeps the fur fluffy ✨',
    'Time for a little refresh with {name}',
    '{name} cheers for every sip 💧',
  ],
}

/** Notification text number index (rotates, any integer works). */
export function reminderCopy(index: number, lang: Lang, bunnyName: string): string {
  const list = COPY[lang]
  const i = ((Math.trunc(index) % list.length) + list.length) % list.length
  return list[i].replaceAll('{name}', bunnyName)
}

export const REMINDER_COPY_COUNT = COPY.en.length
