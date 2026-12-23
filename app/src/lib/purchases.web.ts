import { PRODUCTS, type PlusStatus, type ProductId } from '@shared/index.ts'
import { PURCHASES } from './flags'
import type { PlanOffer, ProductOffer } from './purchases'

/**
 * Fake store for the web build (tests only, see purchases.ts for the real one): fixed euro prices, every purchase
 * succeeds at once, a bought plan turns Plus on with a 7 day trial. Packs are not credited (the server does that from
 * RevenueCat webhooks). The fake Plus status lives in localStorage, like a store account would.
 */
export type { Plan, PlanOffer, ProductOffer } from './purchases'

const KEY = 'bunny-sip.fake-purchases'
const DAY = 86_400_000
export const NO_PLUS: PlusStatus = { active: false, until: null, plan: null, trial: false }

const PRICES: Record<ProductId, number> = { coins_250: 1.99, coins_700: 4.99, coins_1600: 9.99, box_1: 1.99, box_2: 3.49, box_5: 7.99 }
const euro = (value: number) => `${value.toFixed(2).replace('.', ',')} €`

let listener: ((status: PlusStatus) => void) | null = null
let userId: string | null = null

const load = (): PlusStatus => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? NO_PLUS
  } catch {
    return NO_PLUS
  }
}

function save(status: PlusStatus) {
  try {
    localStorage.setItem(KEY, JSON.stringify(status))
  } catch {
    // No storage (tests): the status still reaches the listener.
  }
  listener?.(status)
}

export const available = () => PURCHASES

export function configure(onPlus: (status: PlusStatus) => void) {
  listener = onPlus
}

export async function identify(id: string | null) {
  userId = id
}

export async function appUserId(): Promise<string | null> {
  return userId
}

export async function setAnalyticsId() {}

export async function plans(): Promise<PlanOffer[]> {
  return [
    { kind: 'plan', plan: 'yearly', price: '29,99 €', value: 29.99, perMonth: '2,50 €', trialDays: 7, ref: null },
    { kind: 'plan', plan: 'monthly', price: '4,99 €', value: 4.99, perMonth: '4,99 €', trialDays: 0, ref: null },
  ]
}

export async function products(): Promise<ProductOffer[]> {
  return (Object.keys(PRODUCTS) as ProductId[]).map((id) => ({ kind: 'product', id, price: euro(PRICES[id]), value: PRICES[id], currency: 'EUR', ref: null }))
}

export async function buy(offer: PlanOffer | ProductOffer): Promise<boolean> {
  if (offer.kind === 'plan') {
    const days = offer.trialDays || (offer.plan === 'yearly' ? 365 : 30)
    save({ active: true, until: new Date(Date.now() + days * DAY).toISOString(), plan: offer.plan, trial: offer.trialDays > 0 })
  }
  return true
}

export async function restore(): Promise<PlusStatus> {
  const status = load()
  listener?.(status)
  return status
}

export async function manageUrl(): Promise<string | null> {
  return null
}
