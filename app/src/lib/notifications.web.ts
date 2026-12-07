import { Linking } from 'react-native'

/**
 * Web build (Playwright tests): no reminders. Same API as notifications.ts without importing expo-notifications,
 * which only logs warnings on web.
 */
export const supported = false
export const CHANNEL_ID = 'sip-reminders'
export const CATEGORY_ID = 'sip'
export const LOG_ACTION = 'log-250'

export type PermissionState = 'granted' | 'undetermined' | 'denied' | 'unsupported'
export type Reminder = { date: Date; title: string; body: string }

export const setupNotifications = async (_actionTitle: string) => undefined
export const getPermission = async (): Promise<PermissionState> => 'unsupported'
export const askPermission = async (): Promise<PermissionState> => 'unsupported'
export const openSystemSettings = () => Linking.openSettings()
export const replaceReminders = async (_reminders: Reminder[]) => undefined
export const confirmInPlace = async (_identifier: string, _title: string, _body: string) => undefined
export const listenToResponses = (_onAction: (action: string, notificationId: string) => unknown) => () => undefined
export const registerBackgroundTask = async (_taskName: string) => null
