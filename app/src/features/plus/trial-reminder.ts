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

/**
 * After a trial purchase: a local notification on reminderDay(). Asks for permission if it may still ask, skips
 * quietly when notifications are denied. No-op on web.
 */
export async function scheduleTrialReminder(trialDays: number, bunny: string, now = Date.now()) {
  const day = reminderDay(trialDays)
  if (!notify.supported || !day) return
  await setupNotifications()
  if ((await notify.askPermission()) !== 'granted') return
  await notify.scheduleOnce(TRIAL_REMINDER_ID, {
    date: new Date(now + day * DAY),
    title: t(`Deine Plus Testwoche endet in ${TRIAL_REMINDER_DAYS} Tagen`, `Your Plus trial ends in ${TRIAL_REMINDER_DAYS} days`),
    body: t(
      `${bunny} sagt Bescheid: Wenn du nicht kündigst, geht Plus danach weiter. Kündigen geht jederzeit im Store.`,
      `${bunny} lets you know: unless you cancel, Plus continues after that. You can cancel any time in the store.`,
    ),
  })
}

/** Drops the reminder once Plus ended or the trial turned into a paid plan. */
export function cancelTrialReminderUnlessTrial(status: PlusStatus) {
  if (status.active && status.trial) return
  notify.cancelOnce(TRIAL_REMINDER_ID).catch(() => undefined)
}
