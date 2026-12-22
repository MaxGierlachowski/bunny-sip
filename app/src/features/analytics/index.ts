import { useSegments } from 'expo-router'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { isPlusActive, usePlusStore } from '@/features/plus/state'
import { flushAnalytics, track, useAnalytics } from '@/lib/analytics'
import { useAuth } from '@/lib/auth'
import { useApp } from '@/store'

/** Coming back sooner than this (a store or permission dialog, a glance elsewhere) is the same visit. */
const NEW_VISIT_MS = 5 * 60_000

/** "yearly", "monthly", "trial" or "none". */
function plusPlan() {
  if (!isPlusActive()) return 'none'
  const { device } = usePlusStore.getState()
  const plus = device.active ? device : useApp.getState().store?.plus
  return plus?.trial ? 'trial' : (plus?.plan ?? 'none')
}

const appOpened = () => track('app_opened', { plus: plusPlan(), signed_in: !!useAuth.getState().token })

/** Started once by AppServices: the first start, app opens, and a retry of unsent events on every return. */
export function startAnalytics(): () => void {
  // An undecided user in the onboarding is new; after an update the onboarding is already done.
  if (useAnalytics.getState().consent === null && !useApp.getState().onboarded) track('app_installed')
  appOpened()
  let leftAt = 0
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'background') leftAt = Date.now()
    if (state !== 'active' || !leftAt) return
    if (Date.now() - leftAt > NEW_VISIT_MS) appOpened()
    leftAt = 0
    void flushAnalytics()
  })
  return () => sub.remove()
}

/** Tracks every screen by its route pattern ("/day/[key]"), so no ids or dates are sent. */
export function useScreenViews() {
  const path = `/${useSegments().filter((s) => !s.startsWith('(')).join('/')}`
  useEffect(() => track('screen_view', { __path: path }), [path])
}
