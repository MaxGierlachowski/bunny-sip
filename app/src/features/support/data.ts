import { randomUUID } from 'expo-crypto'
import { router } from 'expo-router'
import { AppState } from 'react-native'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { SupportMessage } from '@shared/index.ts'
import { request, type RequestOptions } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import * as notify from '@/lib/notifications'
import { storage } from '@/store/storage'

/**
 * Support chat with the Bunny Sip team. The server proxies a self-hosted Chatwoot (server/src/support.ts); the app only
 * knows a random device id, created on first use. Agent replies arrive as pushes on the "support" channel.
 */
type SupportState = {
  deviceId: string | null
  /** Wrote at least once: from then on the push token is kept registered. */
  used: boolean
  messages: SupportMessage[]
  loaded: boolean
  /** null = not checked yet, false = this server has no support chat. */
  available: boolean | null
}

export const useSupport = create<SupportState>()(
  persist(() => ({ deviceId: null, used: false, messages: [], loaded: false, available: null }) as SupportState, {
    name: 'bunny-sip-support',
    storage,
    partialize: (s) => ({ deviceId: s.deviceId, used: s.used, messages: s.messages }),
  }),
)

function deviceId() {
  const current = useSupport.getState().deviceId
  if (current) return current
  const id = randomUUID()
  useSupport.setState({ deviceId: id })
  return id
}

async function api<T>(path: string, options: RequestOptions = {}) {
  const { data } = await request<T>(useAuth.getState().serverUrl, path, { ...options, headers: { 'x-support-device': deviceId() } })
  return data
}

/** Whether this server offers the support chat (cached for the session). */
export async function checkSupport() {
  if (useSupport.getState().available !== null) return
  const available = await api('/api/support/status').then(() => true, () => false)
  useSupport.setState({ available })
}

export async function loadMessages() {
  const { messages } = await api<{ messages: SupportMessage[] }>('/api/support/messages')
  useSupport.setState({ messages, loaded: true })
}

/** Sends a message (a new conversation after the last one was closed). The first one asks for notifications. */
export async function sendMessage(text: string, email?: string) {
  const { messages } = await api<{ messages: SupportMessage[] }>('/api/support/messages', { method: 'POST', body: { text, email: email || undefined } })
  const first = !useSupport.getState().used
  useSupport.setState({ messages, loaded: true, used: true })
  if (first && notify.supported) await notify.askPermission().catch(() => undefined)
  void registerDevice()
}

/** Keeps this device's push token on the server so replies can reach it. */
async function registerDevice() {
  if (!notify.supported || !useSupport.getState().used) return
  try {
    const pushToken = (await notify.getPermission()) === 'granted' ? await notify.getPushToken() : null
    await api('/api/support/device', { method: 'POST', body: { pushToken, name: useAuth.getState().email ?? undefined } })
  } catch {
    // No Firebase config or offline: replies still show up when the chat opens.
  }
}

/** A tapped reply opens the chat; a reply while the app is open reloads it. Returns a cleanup function. */
export function startSupport(): () => void {
  const isReply = (data: Record<string, unknown>) => data.kind === 'support'
  const offResponses = notify.listenToResponses((_action, _id, data) => isReply(data) && router.navigate('/support'))
  const offReceived = notify.listenToNotifications((data) => isReply(data) && loadMessages().catch(() => undefined))
  const appState = AppState.addEventListener('change', (state) => state === 'active' && void registerDevice())
  void registerDevice()
  return () => {
    offResponses()
    offReceived()
    appState.remove()
  }
}
