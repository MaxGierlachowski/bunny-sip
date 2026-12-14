import type { PlusStatus } from '@shared/index.ts'
import { setupNotifications } from '@/features/reminders'
import { t } from '@/lib/lang'
import * as notify from '@/lib/notifications'

export const TRIAL_REMINDER_ID = 'plus-trial-end'
/** The reminder comes this many days before the trial ends; the paywall and the Plus sheet promise exactly this. */
export const TRIAL_REMINDER_DAYS = 2
const DAY = 86_400_000

/** The day of the trial the reminder comes on (day 5 of 7), 0 when the trial is too short for one. */
export const reminderDay = (trialDays: number) => Math.max(0, trialDays - TRIAL_REMINDER_DAYS)

/** 10:00 on the reminder day, not the hour of the purchase (which may have been late at night). */
export function reminderDate(trialDays: number, now = Date.now()) {
  const date = new Date(now + reminderDay(trialDays) * DAY)
  date.setHours(10, 0, 0, 0)
  return date
}

/**
 * After a trial purchase: a local notification at 10:00 on reminderDay(). Asks for permission if it may still ask, skips
 * quietly when notifications are denied. No-op on web.
 */
export async function scheduleTrialReminder(trialDays: number, bunny: string, now = Date.now()) {
  const day = reminderDay(trialDays)
  if (!notify.supported || !day) return
  await setupNotifications()
  if ((await notify.askPermission()) !== 'granted') return
  await notify.scheduleOnce(TRIAL_REMINDER_ID, {
    date: reminderDate(trialDays, now),
    title: t(`Deine Plus Testwoche endet in ${TRIAL_REMINDER_DAYS} Tagen`, `Your Plus trial ends in ${TRIAL_REMINDER_DAYS} days`),
    body: t(
      `${bunny} sagt Bescheid: Wenn du nicht kündigst, geht Plus danach weiter. Kündigen geht jederzeit im Store.`,
      `${bunny} lets you know: unless you cancel, Plus continues after that. You can cancel any time in the store.`,
    ),
  })
}

/** Drops the reminder once Plus ended, the trial turned into a paid plan or was cancelled (nothing will be charged). */
export function cancelTrialReminderUnlessTrial(status: PlusStatus) {
  if (status.active && status.trial && status.willRenew !== false) return
  notify.cancelOnce(TRIAL_REMINDER_ID).catch(() => undefined)
}
