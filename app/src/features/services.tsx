import { useEffect } from 'react'
import { startReminders } from '@/features/reminders'
import { usePrefs } from '@/features/settings/prefs'
import { offerUpdateOnStart } from '@/features/settings/update'
import { startAutoSync } from '@/lib/sync'

/**
 * Background services, mounted once in the root layout. Renders nothing.
 * - sync: on start, sign in, foreground, 3 s after local changes, retries with backoff while offline
 * - reminders: rescheduled on start, after every log or settings change, on foreground; handles the "Log 250 ml" action
 * - app update: on start (Android release builds), cleans up the last APK and offers a newer release
 */
export function AppServices() {
  // Subscribing loads the persisted haptics preference.
  usePrefs((s) => s.haptics)
  useEffect(() => startAutoSync(), [])
  useEffect(() => startReminders(), [])
  useEffect(() => {
    void offerUpdateOnStart()
  }, [])
  return null
}
