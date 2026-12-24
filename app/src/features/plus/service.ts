import * as purchases from '@/lib/purchases'
import { analytics } from '@/lib/analytics'
import { authed, useAuth } from '@/lib/auth'
import { usePlusStore } from './state'
import { hasOfficialAccount, refreshStore } from './store-api'
import { cancelTrialReminderUnlessTrial } from './trial-reminder'

const linkAnalytics = () => void purchases.setAnalyticsId(analytics.getState().id).catch(() => undefined)

/** The running identify(): resolves to the account id RevenueCat was logged in with, null when anonymous. */
let identifying: Promise<string | null> = Promise.resolve(null)

/**
 * Links the store account to ours (official server only), then loads the server's store state, so a guest who
 * bought and then signs up sees what the server credited.
 */
async function identify(canBuy: boolean): Promise<string | null> {
  const official = hasOfficialAccount()
  const id = official && canBuy ? ((await authed<{ id: string }>('/api/me')).data?.id ?? null) : null
  if (canBuy) {
    await purchases.identify(id)
    linkAnalytics()
  }
  if (official) await refreshStore().catch(() => undefined)
  return id
}

/**
 * Before a coin or box purchase: RevenueCat has to buy as our account, or the server never learns whose coins they
 * are. Waits for a running identify, tries once more after a failure and checks the store's own id.
 */
export async function readyToBuy(): Promise<boolean> {
  let id = await identifying.catch(() => null)
  if (!id && hasOfficialAccount()) id = await (identifying = identify(purchases.available())).catch(() => null)
  return !!id && (await purchases.appUserId()) === id
}

/**
 * Started once by AppServices: configures the store SDK (where purchases work), keeps the device's Plus status
 * current, logs in or out of RevenueCat with the account and reloads the store state on every sign in.
 * Never restores purchases on its own.
 */
export function startPurchases(): () => void {
  const canBuy = purchases.available()
  if (canBuy)
    purchases.configure((status) => {
      usePlusStore.getState().setDevice(status)
      cancelTrialReminderUnlessTrial(status)
    })
  const run = () => {
    identifying = identify(canBuy)
    identifying.catch(() => undefined)
  }
  run()
  let linked = analytics.getState().id
  const stopAnalytics = analytics.subscribe(() => {
    const { id } = analytics.getState()
    if (id === linked) return
    linked = id
    linkAnalytics()
  })
  const stopAuth = useAuth.subscribe((s, prev) => {
    if (s.token !== prev.token || s.serverUrl !== prev.serverUrl) run()
  })
  return () => {
    stopAnalytics()
    stopAuth()
  }
}
