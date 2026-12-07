import { AppState, Platform } from 'react-native'
import { readPermission, setupNotifications } from '@/features/reminders'
import { authed, beforeSignOut, useAuth } from '@/lib/auth'
import { lang } from '@/lib/lang'
import * as notify from '@/lib/notifications'

/**
 * Friend pushes: this device's FCM token goes to the server while signed in and notifications are allowed, again
 * whenever the token changes, and is dropped before a sign out. Without the Firebase config (google-services.json)
 * there is no token: that is skipped quietly. Web has no pushes (notifications.web.ts).
 */
let registered: string | null = null
let warned = false

async function register(token?: string) {
  if (!notify.supported || !useAuth.getState().token) return
  try {
    if ((await notify.getPermission()) !== 'granted') return
    const pushToken = token ?? (await notify.getPushToken())
    if (pushToken === registered) return
    await authed('/api/push/token', { method: 'POST', body: { token: pushToken, platform: Platform.OS === 'ios' ? 'ios' : 'android', lang } })
    registered = pushToken
  } catch (e) {
    if (__DEV__ && !warned) console.warn(`Friend pushes are off on this device: ${(e as Error).message}`)
    warned = true
  }
}

async function unregister() {
  if (!registered) return
  const token = registered
  registered = null
  await authed('/api/push/token', { method: 'DELETE', body: { token }, timeoutMs: 5000 })
}

/** Asks for notifications (only when the user wants them) and registers for friend pushes. Resolves true when allowed. */
export async function enableFriendPush(): Promise<boolean> {
  if (!notify.supported) return false
  await setupNotifications().catch(() => undefined)
  const granted = (await notify.askPermission()) === 'granted'
  await readPermission()
  if (granted) await register()
  return granted
}

/** Keeps the push token registered: now, on sign in, on foreground and when it changes. Returns a cleanup function. */
export function startPush(): () => void {
  if (!notify.supported) return () => undefined
  const offAuth = useAuth.subscribe((s, prev) => {
    if (s.token === prev.token) return
    registered = null
    void register()
  })
  const appState = AppState.addEventListener('change', (state) => state === 'active' && void register())
  const offToken = notify.listenToPushToken((token) => register(token))
  const offSignOut = beforeSignOut(unregister)
  void register()
  return () => {
    offAuth()
    appState.remove()
    offToken()
    offSignOut()
  }
}
