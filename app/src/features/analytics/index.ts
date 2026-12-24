import { watchVisits } from '@mxgi/app-kit/native'
import { isPlusActive, usePlusStore } from '@/features/plus/state'
import { analytics, track } from '@/lib/analytics'
import { useAuth } from '@/lib/auth'
import { useApp } from '@/store'

/** "yearly", "monthly", "trial" or "none". */
function plusPlan() {
  if (!isPlusActive()) return 'none'
  const { device } = usePlusStore.getState()
  const plus = device.active ? device : useApp.getState().store?.plus
  return plus?.trial ? 'trial' : (plus?.plan ?? 'none')
}

/** Started once by AppServices: the first start, app opens, and a retry of unsent events on every return. */
export function startAnalytics(): () => void {
  // An undecided user in the onboarding is new; after an update the onboarding is already done.
  if (analytics.getState().consent === null && !useApp.getState().onboarded) track('app_installed')
  return watchVisits({
    opened: () => track('app_opened', { plus: plusPlan(), signed_in: !!useAuth.getState().token }),
    returned: () => void analytics.flush(),
  })
}
