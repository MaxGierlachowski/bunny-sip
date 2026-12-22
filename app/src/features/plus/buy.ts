import { track } from '@/lib/analytics'
import * as purchases from '@/lib/purchases'
import type { PlanOffer, ProductOffer } from '@/lib/purchases'
import type { PlusPlacement } from './state'

/** purchases.buy with the events of the purchase funnel: started, then completed, cancelled or failed. */
export async function buyTracked(offer: PlanOffer | ProductOffer, placement: PlusPlacement): Promise<boolean> {
  const props = { placement, kind: offer.kind, product: offer.kind === 'plan' ? offer.plan : offer.id, trial: offer.kind === 'plan' && offer.trialDays > 0 }
  track('purchase_started', props)
  try {
    const bought = await purchases.buy(offer)
    track(bought ? 'purchase_completed' : 'purchase_cancelled', props)
    return bought
  } catch (error) {
    track('purchase_failed', { ...props, code: (error as { code?: string }).code })
    throw error
  }
}
