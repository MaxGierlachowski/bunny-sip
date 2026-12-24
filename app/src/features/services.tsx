import { useScreenViews } from '@mxgi/app-kit/screens'
import { useEffect } from 'react'
import { startAnalytics } from '@/features/analytics'
import { ConsentSheet } from '@/features/analytics/consent-sheet'
import { startFriends } from '@/features/friends/data'
import { startPush } from '@/features/friends/push'
import { startPurchases } from '@/features/plus/service'
import { startReminders } from '@/features/reminders'
import { usePrefs } from '@/features/settings/prefs'
import { StoreUpdatePrompt } from '@/features/settings/store-update'
import { startSupport } from '@/features/support/data'
import { offerUpdateOnStart } from '@/features/settings/update'
import { track } from '@/lib/analytics'
import { startAutoSync } from '@/lib/sync'
import { startWidgetUpdates } from '@/widgets/update'

/**
 * Background services, mounted once in the root layout. Renders only the analytics question, until it is answered,
 * and the update prompt of store builds.
 * - sync: on start, sign in, foreground, 3 s after local changes, retries with backoff while offline
 * - reminders: rescheduled on start, after every log or settings change, on foreground; handles the "Log 250 ml" action
 * - friends: loaded on start, sign in, foreground and friend pushes; a tapped friend push opens the Friends tab
 * - push: the FCM token is registered while signed in and dropped before sign out
 * - support: a tapped reply opens the chat, the push token stays registered once the user wrote to us
 * - purchases: the store SDK reports Plus, follows sign in and out (RevenueCat app user id)
 * - widgets (Android): redrawn after logs, goal, cup or Plus changes and on foreground
 * - analytics: app opens and screens, sent only with consent (lib/analytics.ts)
 * - app update: on start (Android release builds), cleans up the last APK and offers a newer release
 * - store update: on start and foreground (Google Play, App Store and TestFlight builds only, docs/updates.md)
 */
export function AppServices() {
  // Subscribing loads the persisted haptics preference.
  usePrefs((s) => s.haptics)
  useScreenViews(track)
  useEffect(() => startAnalytics(), [])
  useEffect(() => startAutoSync(), [])
  useEffect(() => startReminders(), [])
  useEffect(() => startFriends(), [])
  useEffect(() => startPush(), [])
  useEffect(() => startSupport(), [])
  useEffect(() => startPurchases(), [])
  useEffect(() => startWidgetUpdates(), [])
  useEffect(() => {
    void offerUpdateOnStart()
  }, [])
  return (
    <>
      <ConsentSheet />
      <StoreUpdatePrompt />
    </>
  )
}
