import { Linking } from 'react-native'
import type { PushKind } from '@shared/index.ts'

/**
 * Web build (Playwright tests): no reminders and no pushes. Same API as notifications.ts without importing expo-notifications,
 * which only logs warnings on web.
 */
export const supported = false
export const CHANNEL_ID = 'sip-reminders'
export const CATEGORY_ID = 'sip'
export const LOG_ACTION = 'log-250'
export const FRIENDS_CHANNEL_ID = 'friends'
export const SUPPORT_CHANNEL_ID = 'support'

export type PermissionState = 'granted' | 'undetermined' | 'denied' | 'unsupported'
export type Reminder = { date: Date; title: string; body: string }
export type FriendPush = { kind: PushKind; friendId: string }
export type ResponseHandler = (action: string, notificationId: string, data: Record<string, unknown>) => unknown

export const setupNotifications = async (_actionTitle: string) => undefined
export const getPermission = async (): Promise<PermissionState> => 'unsupported'
export const askPermission = async (): Promise<PermissionState> => 'unsupported'
export const openSystemSettings = () => Linking.openSettings()
export const replaceReminders = async (_reminders: Reminder[]) => undefined
export const scheduleOnce = async (_identifier: string, _reminder: Reminder) => undefined
export const cancelOnce = async (_identifier: string) => undefined
export const confirmInPlace = async (_identifier: string, _title: string, _body: string) => undefined
export const friendPush = (_data: Record<string, unknown>): FriendPush | null => null
export const listenToResponses = (_onResponse: ResponseHandler) => () => undefined
export const listenToNotifications = (_onData: (data: Record<string, unknown>) => unknown) => () => undefined
export const getPushToken = async (): Promise<string> => {
  throw new Error('No push on web')
}
export const listenToPushToken = (_onToken: (token: string) => unknown) => () => undefined
export const registerBackgroundTask = async (_taskName: string) => null
