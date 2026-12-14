import * as purchases from '@/lib/purchases'
import { authed, useAuth } from '@/lib/auth'
import { usePlusStore } from './state'
import { hasOfficialAccount, refreshStore } from './store-api'

/** Links the store account to ours (official server only) and loads the server's store state. */
async function identify() {
  const official = hasOfficialAccount()
  const id = official ? (await authed<{ id: string }>('/api/me')).data?.id : null
  await purchases.identify(id ?? null)
  if (official) await refreshStore()
}

/**
 * Started once by AppServices: configures the store SDK, keeps the device's Plus status current and logs in or out
 * of RevenueCat with the account. Never restores purchases on its own.
 */
export function startPurchases(): () => void {
  if (!purchases.available()) return () => undefined
  purchases.configure((status) => usePlusStore.getState().setDevice(status))
  const run = () => void identify().catch(() => undefined)
  run()
  return useAuth.subscribe((s, prev) => {
    if (s.token !== prev.token || s.serverUrl !== prev.serverUrl) run()
  })
}
