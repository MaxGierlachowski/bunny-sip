import { rewards, type BoxResult, type StoreState } from '@shared/index.ts'
import { authed, DEFAULT_SERVER_URL, useAuth } from '@/lib/auth'
import { useApp } from '@/store'

/** Coins and boxes live on the official server; an account there is needed to buy and open them. */
export const useOfficialAccount = () => useAuth((s) => !!s.token && s.serverUrl === DEFAULT_SERVER_URL)
export const hasOfficialAccount = () => {
  const { token, serverUrl } = useAuth.getState()
  return !!token && serverUrl === DEFAULT_SERVER_URL
}

/** GET /api/store into the app store. */
export async function refreshStore(): Promise<StoreState> {
  const { data } = await authed<StoreState>('/api/store')
  useApp.getState().setStore(data)
  return data
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Refreshes the store until `done` holds; null when it did not within `tries` (the next sync brings it). */
async function awaitStore(done: (store: StoreState) => boolean, tries = 6, every = 1500): Promise<StoreState | null> {
  for (let i = 0; i < tries; i++) {
    await sleep(every)
    const next = await refreshStore().catch(() => null)
    if (next && done(next)) return next
  }
  return null
}

/** After a pack purchase: RevenueCat tells the server by webhook, usually within seconds. Waits for new coins or boxes. */
export const awaitCredit = (before: StoreState | null) =>
  awaitStore((next) => next.coins !== (before?.coins ?? 0) || next.boxesBought !== (before?.boxesBought ?? 0))

/** After a Plus purchase: waits until the server knows too (bonus boxes, Plus coins, other devices). */
export const awaitPlus = () => (hasOfficialAccount() ? awaitStore((next) => next.plus.active) : Promise.resolve(null))

/** Opens a closed box on the server (it rolls), then keeps the new store state. */
export async function openBox(source: string): Promise<BoxResult> {
  const { entries, settings, gifts, store } = useApp.getState()
  const { epics, won } = rewards(entries, settings, gifts, store)
  const owned = [...new Set([...(settings.wardrobe ?? []), ...epics, ...won])]
  const { data } = await authed<BoxResult>('/api/shop/box', { method: 'POST', body: { source, owned } })
  useApp.getState().setStore(data.store)
  return data
}
