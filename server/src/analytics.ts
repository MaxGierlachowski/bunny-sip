/**
 * Sends purchases from RevenueCat webhooks to the shared OpenPanel (docs/analytics.md): trials, subscriptions, packs and
 * revenue. The analytics id is only known for users who agreed in the app; everyone else counts without any id.
 */
import { planOf, type StoreEvent } from './store.ts'

export type AnalyticsOptions = { url?: string; secret?: string; fetch?: typeof fetch }

/** The "Server" client of the Bunny Sip project in the shared OpenPanel (docs/analytics.md). */
const CLIENT_ID = '7b0a52c6-3f0e-4c55-9d1c-5a2f1f7f6a02'

function eventName(e: StoreEvent, isPlus: boolean) {
  const trial = e.period_type === 'TRIAL'
  switch (e.type) {
    case 'INITIAL_PURCHASE':
      return trial ? 'trial_started' : 'subscription_started'
    case 'RENEWAL':
      return e.is_trial_conversion ? 'trial_converted' : 'subscription_renewed'
    case 'CANCELLATION':
      return isPlus ? 'subscription_cancelled' : 'pack_refunded'
    case 'EXPIRATION':
      return 'subscription_expired'
    case 'BILLING_ISSUE':
      return 'billing_issue'
    case 'NON_RENEWING_PURCHASE':
      return 'pack_bought'
    default:
      return null
  }
}

/** Tracks one new webhook event. Never throws: a missing dashboard must not make RevenueCat repeat the webhook. */
export async function trackPurchase(e: StoreEvent, isPlus: boolean, { url, secret, fetch: send = fetch }: AnalyticsOptions) {
  const name = eventName(e, isPlus)
  if (!url || !secret || !name) return
  const profileId = e.subscriber_attributes?.analytics_id?.value || undefined
  const properties = {
    product: e.product_id,
    plan: isPlus ? planOf(e.product_id ?? '') : null,
    store: e.store,
    reason: e.cancel_reason ?? e.expiration_reason,
    country: e.country_code,
    trial: e.period_type === 'TRIAL',
    sandbox: e.environment === 'SANDBOX',
    // US dollars from RevenueCat, negative for refunds.
    usd_cents: Math.round((e.price ?? 0) * 100),
    ...(e.event_timestamp_ms && { __timestamp: new Date(e.event_timestamp_ms).toISOString() }),
  }
  const track = async (event: string, more = {}) => {
    const res = await send(`${url}/track`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': 'bunny-sip-api/1.0', 'openpanel-client-id': CLIENT_ID, 'openpanel-client-secret': secret },
      body: JSON.stringify({ type: 'track', payload: { name: event, profileId, properties: { ...properties, ...more } } }),
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) throw new Error(`OpenPanel answered ${res.status}`)
  }
  try {
    await track(name)
    // OpenPanel counts cents and refuses negative revenue. Test purchases are no revenue.
    if (properties.usd_cents > 0 && !properties.sandbox) await track('revenue', { __revenue: properties.usd_cents })
  } catch (error) {
    console.error('Analytics failed', error)
  }
}
