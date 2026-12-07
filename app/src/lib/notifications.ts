import * as Notifications from 'expo-notifications'
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications'
import { Linking, Platform } from 'react-native'

/**
 * Thin layer over expo-notifications for local reminders (docs/research/02-ui-guidelines.md 4.4):
 * Android channel "Sip reminders" at default importance, iOS interruption level Active, one category with
 * a "Log 250 ml" action. Web uses notifications.web.ts (no-op).
 *
 * The action on Android logs without opening the app: a background task (features/reminders/background.ts) runs
 * it when the app is in the background or killed. iOS has no such task for action taps, so there the action opens
 * the app, which logs it from the launch response (getLastNotificationResponseAsync) or the listener.
 */
export const supported = Platform.OS !== 'web'
export const CHANNEL_ID = 'sip-reminders'
export const CATEGORY_ID = 'sip'
export const LOG_ACTION = 'log-250'

export type PermissionState = 'granted' | 'undetermined' | 'denied' | 'unsupported'

let setup: Promise<void> | null = null

/** Handler, channel and category. Safe to call often; runs once. */
export function setupNotifications(actionTitle: string): Promise<void> {
  if (!supported) return Promise.resolve()
  setup ??= (async () => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    })
    // Android 13+ only shows the permission prompt once a channel exists.
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Sip reminders',
      importance: AndroidImportance.DEFAULT,
    })
    await Notifications.setNotificationCategoryAsync(CATEGORY_ID, [
      { identifier: LOG_ACTION, buttonTitle: actionTitle, options: { opensAppToForeground: Platform.OS === 'ios' } },
    ])
  })().catch((e) => {
    setup = null
    throw e
  })
  return setup
}

function toState(p: Notifications.NotificationPermissionsStatus): PermissionState {
  const ios = p.ios?.status
  if (p.granted || ios === IosAuthorizationStatus.PROVISIONAL || ios === IosAuthorizationStatus.EPHEMERAL) return 'granted'
  return p.status === 'undetermined' ? 'undetermined' : 'denied'
}

export async function getPermission(): Promise<PermissionState> {
  if (!supported) return 'unsupported'
  return toState(await Notifications.getPermissionsAsync())
}

/** Shows the system prompt if it may still be shown; otherwise just reports the state. */
export async function askPermission(): Promise<PermissionState> {
  if (!supported) return 'unsupported'
  const current = await Notifications.getPermissionsAsync()
  if (toState(current) === 'granted' || !current.canAskAgain) return toState(current)
  return toState(await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } }))
}

/** "Open notification settings": the app's page in the system settings. */
export const openSystemSettings = () => Linking.openSettings()

export type Reminder = { date: Date; title: string; body: string }

/** Replaces all scheduled reminders with these. */
export async function replaceReminders(reminders: Reminder[]) {
  if (!supported) return
  await Notifications.cancelAllScheduledNotificationsAsync()
  for (const r of reminders) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, categoryIdentifier: CATEGORY_ID, interruptionLevel: 'active', data: { kind: 'reminder' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.date, channelId: CHANNEL_ID },
    })
  }
}

/** Replaces a shown notification with a quiet confirmation ("Logged 250 ml"). */
export async function confirmInPlace(identifier: string, title: string, body: string) {
  if (!supported) return
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { title, body, sound: false, interruptionLevel: 'passive' },
    trigger: { channelId: CHANNEL_ID },
  })
}

/**
 * Calls `onAction(actionId, notificationId)` for every notification response: while the app runs and the one that
 * launched it. Each response is handled once. Returns a cleanup function.
 */
export function listenToResponses(onAction: (action: string, notificationId: string) => unknown): () => void {
  if (!supported) return () => undefined
  const seen = new Set<string>()
  const handle = (response: Notifications.NotificationResponse | null) => {
    if (!response) return
    const id = response.notification.request.identifier
    const key = `${id}|${response.actionIdentifier}|${response.notification.date}`
    if (seen.has(key)) return
    seen.add(key)
    void onAction(response.actionIdentifier, id)
    Notifications.clearLastNotificationResponseAsync().catch(() => undefined)
  }
  const sub = Notifications.addNotificationResponseReceivedListener(handle)
  Notifications.getLastNotificationResponseAsync().then(handle, () => undefined)
  return () => sub.remove()
}

/** Android: runs the task (defined with expo-task-manager) for action taps while the app is in the background or killed. */
export function registerBackgroundTask(taskName: string) {
  return Notifications.registerTaskAsync(taskName)
}
