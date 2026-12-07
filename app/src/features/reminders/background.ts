import type { NotificationTaskPayload } from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'
import { Platform } from 'react-native'
import { registerBackgroundTask } from '@/lib/notifications'
import { handleReminderAction } from '.'

/**
 * "Log 250 ml" while the app is in the background or killed (Android). expo-notifications runs this task for action
 * taps that do not open the app; expo-task-manager loads the JS bundle headless for it. Imported first by the entry
 * file (index.ts), because tasks must be defined in module scope before the app renders.
 */
export const REMINDER_ACTION_TASK = 'bunny-sip-reminder-action'

export async function runReminderTask({ data }: TaskManager.TaskManagerTaskBody<NotificationTaskPayload>) {
  if (!data || !('actionIdentifier' in data)) return
  const id = data.notification?.request?.identifier
  if (id) await handleReminderAction(data.actionIdentifier, id)
}

if (Platform.OS === 'android') {
  TaskManager.defineTask(REMINDER_ACTION_TASK, runReminderTask)
  registerBackgroundTask(REMINDER_ACTION_TASK).catch(() => undefined)
}
