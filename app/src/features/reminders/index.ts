import { useEffect } from 'react'
import { AppState } from 'react-native'
import { create } from 'zustand'
import { formatVolume, planReminders, reminderCopy, todayStats } from '@shared/index.ts'
import { track } from '@/lib/analytics'
import { lang, t } from '@/lib/lang'
import * as notify from '@/lib/notifications'
import { useApp, whenHydrated } from '@/store'

/**
 * Sip reminders (PLAN 2.1.6): planReminders() decides the times, this module turns them into local notifications
 * and keeps them fresh after every log, settings change and app start.
 */
const LOG_ML = 250
const actionTitle = () => t(`${LOG_ML} ml trinken`, `Log ${LOG_ML} ml`)

/** Handler, channels and the reminder category; needed before asking for permission (Android 13+). */
export const setupNotifications = () => notify.setupNotifications(actionTitle())

let queue: Promise<void> = Promise.resolve()

/** Cancels and reschedules the reminders from the current store. Calls run one after another. */
export function scheduleReminders(now = new Date()): Promise<void> {
  if (!notify.supported) return Promise.resolve()
  queue = queue.then(async () => {
    const { settings, entries } = useApp.getState()
    await notify.setupNotifications(actionTitle())
    const allowed = settings.reminders.enabled && (await notify.getPermission()) === 'granted'
    const times = allowed ? planReminders(settings, entries, now) : []
    await notify.replaceReminders(
      times.map((date) => ({
        date,
        title: t('Zeit für einen Schluck', 'Time for a sip'),
        // Rotates with the hour of the slot, so neighbouring reminders never repeat.
        body: reminderCopy(Math.floor(date.getTime() / 3_600_000), lang, settings.bunnyName),
      })),
    )
  }).catch(() => undefined)
  return queue
}

/**
 * Turns reminders on: asks the OS permission (only now, never at launch), saves the setting and schedules.
 * Resolves false when notifications are not allowed; the setting then stays off.
 */
export async function requestReminders(): Promise<boolean> {
  if (!notify.supported) return false
  await notify.setupNotifications(actionTitle()).catch(() => undefined)
  const permission = await notify.askPermission()
  usePermission.setState({ state: permission })
  const granted = permission === 'granted'
  if (granted) {
    const { settings, updateSettings } = useApp.getState()
    updateSettings({ reminders: { ...settings.reminders, enabled: true } })
  }
  await scheduleReminders()
  return granted
}

/**
 * Notification action "Log 250 ml": logs water once per reminder, confirms in place of the reminder and reschedules.
 * Called by the response listener while the app runs, for the response that launched the app, and on Android by the
 * background task when the app is in the background or killed (./background.ts). Resolves true when it logged.
 */
export async function handleReminderAction(action: string, notificationId: string): Promise<boolean> {
  if (action !== notify.LOG_ACTION) return false
  await whenHydrated()
  if (!useApp.getState().markReminderHandled(notificationId)) return false
  useApp.getState().logDrink({ drink: 'water', amountMl: LOG_ML })
  track('drink_logged', { source: 'reminder' })
  const { entries, settings } = useApp.getState()
  const today = formatVolume(todayStats(entries, settings, new Date()).drankMl, settings.units, lang)
  await notify
    .confirmInPlace(notificationId, t(`${LOG_ML} ml eingetragen`, `Logged ${LOG_ML} ml`), t(`${today} heute 💧`, `${today} today 💧`))
    .catch(() => undefined)
  await scheduleReminders()
  return true
}

/** Keeps reminders scheduled: now, after store changes (debounced), when the app returns. Returns a cleanup function. */
export function startReminders(): () => void {
  if (!notify.supported) return () => undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const soon = () => {
    clearTimeout(timer)
    timer = setTimeout(() => void scheduleReminders(), 500)
  }
  const offStore = useApp.subscribe((s, prev) => {
    if (s.entries !== prev.entries || s.settings !== prev.settings) soon()
  })
  const offApp = AppState.addEventListener('change', (state) => state === 'active' && soon())
  const offResponses = notify.listenToResponses(handleReminderAction)
  void scheduleReminders()
  return () => {
    clearTimeout(timer)
    offStore()
    offApp.remove()
    offResponses()
  }
}

const usePermission = create<{ state: notify.PermissionState }>()(() => ({ state: notify.supported ? 'undetermined' : 'unsupported' }))

/** Reads the OS permission again, e.g. after asking for it elsewhere. */
export const readPermission = () => notify.getPermission().then((state) => usePermission.setState({ state }), () => undefined)

/** OS notification permission, refreshed when the app comes back from the system settings. */
export function useNotificationPermission() {
  useEffect(() => {
    void readPermission()
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void readPermission())
    return () => sub.remove()
  }, [])
  return usePermission((s) => s.state)
}

export { openSystemSettings } from '@/lib/notifications'
