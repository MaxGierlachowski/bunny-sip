import * as purchases from '@/lib/purchases'
import { authed, useAuth } from '@/lib/auth'
import { usePlusStore } from './state'
import { hasOfficialAccount, refreshStore } from './store-api'

/**
 * Links the store account to ours (official server only), then loads the server's store state, so a guest who
 * bought and then signs up sees what the server credited.
 */
async function identify(canBuy: boolean) {
  const official = hasOfficialAccount()
  if (canBuy) {
    const id = official ? (await authed<{ id: string }>('/api/me')).data?.id : null
    await purchases.identify(id ?? null)
  }
  if (official) await refreshStore()
}

/**
 * Started once by AppServices: configures the store SDK (where purchases work), keeps the device's Plus status
 * current, logs in or out of RevenueCat with the account and reloads the store state on every sign in.
 * Never restores purchases on its own.
 */
export function startPurchases(): () => void {
  const canBuy = purchases.available()
  if (canBuy) purchases.configure((status) => usePlusStore.getState().setDevice(status))
  const run = () => void identify(canBuy).catch(() => undefined)
  run()
  return useAuth.subscribe((s, prev) => {
    if (s.token !== prev.token || s.serverUrl !== prev.serverUrl) run()
  })
}
