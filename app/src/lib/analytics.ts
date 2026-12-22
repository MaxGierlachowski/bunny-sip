import * as Application from 'expo-application'
import { randomUUID } from 'expo-crypto'
import * as Device from 'expo-device'
import { getLocales } from 'expo-localization'
import { Platform } from 'react-native'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { storage } from '@/store/storage'

/**
 * Product analytics through the shared OpenPanel (docs/analytics.md lists every event). Opt-in: nothing leaves the phone
 * before the user agrees, and a "no" drops what was collected. Off in builds without EXPO_PUBLIC_ANALYTICS_URL
 * (development, tests, self-hosted builds). Never track drink amounts, body data, names or addresses.
 */
const API = process.env.EXPO_PUBLIC_ANALYTICS_URL
/** The "App" client of the Bunny Sip project in the shared OpenPanel: public, may only send events. */
const CLIENT_ID = '7b0a52c6-3f0e-4c55-9d1c-5a2f1f7f6a01'
const MAX_QUEUE = 300

export const analyticsAvailable = !!API

type Props = Record<string, string | number | boolean | undefined>
type Event = { name: string; properties: Props }
type AnalyticsState = {
  /** null until the user decides. */
  consent: boolean | null
  /** Random, only while the user agrees, never the account id. */
  id: string | null
  /** Not sent yet; only kept across restarts with consent. */
  queue: Event[]
  setConsent: (consent: boolean) => void
}

export const useAnalytics = create<AnalyticsState>()(
  persist(
    (set, get) => ({
      consent: null,
      id: null,
      queue: [],
      setConsent: (consent) => {
        if (consent === get().consent) return
        set(consent ? { consent, id: randomUUID() } : { consent, id: null, queue: [] })
        void flushAnalytics()
      },
    }),
    {
      name: 'bunny-sip-analytics',
      storage,
      partialize: ({ consent, id, queue }) => ({ consent, id, queue: consent ? queue : [] }),
    },
  ),
)

const device: Props = {
  release: `${Application.nativeApplicationVersion} (${Application.nativeBuildVersion})`,
  country: getLocales()[0]?.regionCode ?? undefined,
  __os: { ios: 'iOS', android: 'Android' }[Platform.OS as string],
  __osVersion: Device.osVersion ?? undefined,
  __brand: Device.brand ?? undefined,
  __model: Device.modelName ?? undefined,
  // OpenPanel would look up the city of the sender's address; the country setting above is enough.
  __ip: '127.0.0.1',
}
/** OpenPanel takes senders without an operating system for servers. */
const userAgent =
  Platform.OS === 'ios' ? `bunny-sip (iPhone; CPU iPhone OS ${Device.osVersion?.replaceAll('.', '_')} like Mac OS X)` : `bunny-sip (Linux; Android ${Device.osVersion})`

/** Records an event and sends it as soon as the user agreed and the phone is online. */
export function track(name: string, properties: Props = {}) {
  if (!API) return
  if (!useAnalytics.persist.hasHydrated()) return void useAnalytics.persist.onFinishHydration(() => track(name, properties))
  if (useAnalytics.getState().consent === false) return
  const event = { name, properties: { ...device, ...properties, __timestamp: new Date().toISOString() } }
  useAnalytics.setState((s) => ({ queue: [...s.queue, event].slice(-MAX_QUEUE) }))
  void flushAnalytics()
}

async function send({ name, properties }: Event, id: string) {
  const res = await fetch(`${API}/track`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'openpanel-client-id': CLIENT_ID, 'user-agent': userAgent },
    body: JSON.stringify({ type: 'track', payload: { name, profileId: id, properties: { ...properties, __deviceId: id } } }),
  })
  if (res.status === 429 || res.status >= 500) throw new Error(`Analytics answered ${res.status}`)
}

let flushing = false

/** Sends the queue in order. Whatever fails stays for the next event or app start. */
export async function flushAnalytics() {
  if (flushing) return
  flushing = true
  try {
    for (let s = useAnalytics.getState(); s.id && s.queue[0]; s = useAnalytics.getState()) {
      const event = s.queue[0]
      await send(event, s.id)
      useAnalytics.setState(({ queue }) => ({ queue: queue.filter((e) => e !== event) }))
    }
  } catch {
    // Offline or the server is down.
  } finally {
    flushing = false
  }
}
