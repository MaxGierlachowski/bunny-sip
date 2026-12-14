import { useEffect } from 'react'
import { startFriends } from '@/features/friends/data'
import { startPush } from '@/features/friends/push'
import { startReminders } from '@/features/reminders'
import { usePrefs } from '@/features/settings/prefs'
import { offerUpdateOnStart } from '@/features/settings/update'
import { startAutoSync } from '@/lib/sync'
import { startWidgetUpdates } from '@/widgets/update'

/**
 * Background services, mounted once in the root layout. Renders nothing.
 * - sync: on start, sign in, foreground, 3 s after local changes, retries with backoff while offline
 * - reminders: rescheduled on start, after every log or settings change, on foreground; handles the "Log 250 ml" action
 * - friends: loaded on start, sign in, foreground and friend pushes; a tapped friend push opens the Friends tab
 * - push: the FCM token is registered while signed in and dropped before sign out
 * - widgets (Android): redrawn after logs, goal, cup or Plus changes and on foreground
 * - app update: on start (Android release builds), cleans up the last APK and offers a newer release
 */
export function AppServices() {
  // Subscribing loads the persisted haptics preference.
  usePrefs((s) => s.haptics)
  useEffect(() => startAutoSync(), [])
  useEffect(() => startReminders(), [])
  useEffect(() => startFriends(), [])
  useEffect(() => startPush(), [])
  useEffect(() => startWidgetUpdates(), [])
  useEffect(() => {
    void offerUpdateOnStart()
  }, [])
  return null
}
