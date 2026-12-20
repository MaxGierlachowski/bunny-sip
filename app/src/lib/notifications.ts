import * as Notifications from 'expo-notifications'
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications'
import { Linking, Platform } from 'react-native'
import type { PushKind } from '@shared/index.ts'
import { t } from './lang'

/**
 * Thin layer over expo-notifications for local reminders (docs/research/02-ui-guidelines.md 4.4):
 * Android channel "Sip reminders" at default importance, iOS interruption level Active, one category with
 * a "Log 250 ml" action. Web uses notifications.web.ts (no-op).
 *
 * The action on Android logs without opening the app: a background task (features/reminders/background.ts) runs
 * it when the app is in the background or killed. iOS has no such task for action taps, so there the action opens
 * the app, which logs it from the launch response (getLastNotificationResponseAsync) or the listener.
 *
 * Friend pushes come from the server through FCM on the "friends" channel (features/friends/push.ts), support replies on
 * the "support" channel (features/support/data.ts).
 */
export const supported = Platform.OS !== 'web'
export const CHANNEL_ID = 'sip-reminders'
export const CATEGORY_ID = 'sip'
export const LOG_ACTION = 'log-250'
export const FRIENDS_CHANNEL_ID = 'friends'
export const SUPPORT_CHANNEL_ID = 'support'

const PUSH_KINDS: PushKind[] = ['request', 'accepted', 'drink', 'goal', 'gift', 'nudge']

/** Payload of a friend push: { kind, friendId }. */
export type FriendPush = { kind: PushKind; friendId: string }

export function friendPush(data: Record<string, unknown>): FriendPush | null {
  const { kind, friendId } = data
  return PUSH_KINDS.includes(kind as PushKind) && typeof friendId === 'string' ? { kind: kind as PushKind, friendId } : null
}

/**
 * The data of a notification. FCM data arrives as `remoteMessage.data` while the app runs and as `content.data`
 * when a tray notification opens the app; iOS keeps it in `payload`.
 */
export function notificationData(notification: Notifications.Notification): Record<string, unknown> {
  const trigger = notification.request.trigger as Notifications.PushNotificationTrigger | null
  return { ...trigger?.remoteMessage?.data, ...trigger?.payload, ...notification.request.content?.data }
}

export type PermissionState = 'granted' | 'undetermined' | 'denied' | 'unsupported'

let setup: Promise<void> | null = null

/** Handler, channel and category. Safe to call often; runs once. */
export function setupNotifications(actionTitle: string): Promise<void> {
  if (!supported) return Promise.resolve()
  setup ??= (async () => {
    // Shown while the app is open too. Friend pushes may play their sound, which on Android also lets them drop down.
    Notifications.setNotificationHandler({
      handleNotification: async (n) => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: !!friendPush(notificationData(n)) || notificationData(n).kind === 'support',
        shouldSetBadge: false,
      }),
    })
    // Android 13+ only shows the permission prompt once a channel exists.
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Sip reminders',
      importance: AndroidImportance.DEFAULT,
    })
    await Notifications.setNotificationChannelAsync(FRIENDS_CHANNEL_ID, {
      name: t('Freunde', 'Friends'),
      importance: AndroidImportance.HIGH,
    })
    await Notifications.setNotificationChannelAsync(SUPPORT_CHANNEL_ID, {
      name: t('Antworten vom Support', 'Support replies'),
      importance: AndroidImportance.HIGH,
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

/** Replaces all scheduled reminders with these. One-off notifications (scheduleOnce) stay. */
export async function replaceReminders(reminders: Reminder[]) {
  if (!supported) return
  for (const n of await Notifications.getAllScheduledNotificationsAsync()) {
    if (!n.content.data?.once) await Notifications.cancelScheduledNotificationAsync(n.identifier)
  }
  for (const r of reminders) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, categoryIdentifier: CATEGORY_ID, interruptionLevel: 'active', data: { kind: 'reminder' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.date, channelId: CHANNEL_ID },
    })
  }
}

/** Schedules (or moves) a one-off notification under `identifier`, e.g. the end of the Plus trial. */
export async function scheduleOnce(identifier: string, { date, title, body }: Reminder) {
  if (!supported) return
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { title, body, interruptionLevel: 'active', data: { kind: identifier, once: true } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
  })
}

export async function cancelOnce(identifier: string) {
  if (!supported) return
  await Notifications.cancelScheduledNotificationAsync(identifier)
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

export type ResponseHandler = (action: string, notificationId: string, data: Record<string, unknown>) => unknown

const responseHandlers = new Set<ResponseHandler>()
const seenResponses = new Set<string>()
let responseSub: { remove: () => void } | null = null

function handleResponse(response: Notifications.NotificationResponse | null) {
  if (!response) return
  const id = response.notification.request.identifier
  const key = `${id}|${response.actionIdentifier}|${response.notification.date}`
  if (seenResponses.has(key)) return
  seenResponses.add(key)
  const data = notificationData(response.notification)
  for (const handler of responseHandlers) void handler(response.actionIdentifier, id, data)
  Notifications.clearLastNotificationResponseAsync().catch(() => undefined)
}

/**
 * Calls `onResponse(actionId, notificationId, data)` for every notification response: while the app runs and the one
 * that launched it. All handlers share one listener, so each response reaches every handler once. Returns a cleanup function.
 */
export function listenToResponses(onResponse: ResponseHandler): () => void {
  if (!supported) return () => undefined
  responseHandlers.add(onResponse)
  if (!responseSub) {
    responseSub = Notifications.addNotificationResponseReceivedListener(handleResponse)
    // Resolves after the handlers added in the same pass (the services start together), so all of them get it.
    Notifications.getLastNotificationResponseAsync().then(handleResponse, () => undefined)
  }
  return () => {
    responseHandlers.delete(onResponse)
    if (responseHandlers.size) return
    responseSub?.remove()
    responseSub = null
  }
}

/** Calls `onData` with the data of every notification that arrives while the app is open. */
export function listenToNotifications(onData: (data: Record<string, unknown>) => unknown): () => void {
  if (!supported) return () => undefined
  const sub = Notifications.addNotificationReceivedListener((n) => void onData(notificationData(n)))
  return () => sub.remove()
}

/** This device's FCM (Android) or APNs (iOS) token for the server. Fails without Firebase config or permission. */
export async function getPushToken(): Promise<string> {
  const { data } = await Notifications.getDevicePushTokenAsync()
  return String(data)
}

/** Calls `onToken` when the OS hands out a new push token. */
export function listenToPushToken(onToken: (token: string) => unknown): () => void {
  if (!supported) return () => undefined
  const sub = Notifications.addPushTokenListener(({ data }) => void onToken(String(data)))
  return () => sub.remove()
}

/** Android: runs the task (defined with expo-task-manager) for action taps while the app is in the background or killed. */
export function registerBackgroundTask(taskName: string) {
  return Notifications.registerTaskAsync(taskName)
}
