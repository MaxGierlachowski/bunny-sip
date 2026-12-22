import assert from 'node:assert/strict'
import { test } from 'node:test'
import { get, signUp, testApp } from './helpers.ts'

const T0 = Date.now() - 60_000
let n = 0

/** An app whose OpenPanel records what it gets; `status` is its answer. */
async function setup(status = 200) {
  const sent: { name: string; profileId?: string; properties: Record<string, unknown> }[] = []
  const fetch = (async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(init.body as string).payload)
    return new Response(null, { status })
  }) as typeof globalThis.fetch
  const { app } = await testApp({ store: { webhookSecret: 'rc', analytics: { url: 'https://analytics.example/api', secret: 's', fetch } } })
  const send = async (event: Record<string, unknown>) => {
    const body = { event: { id: `a-${++n}`, type: 'INITIAL_PURCHASE', event_timestamp_ms: T0, app_user_id: '$RCAnonymousID:1', product_id: 'plus:yearly', entitlement_ids: ['plus'], environment: 'PRODUCTION', store: 'PLAY_STORE', ...event } }
    const res = await app.request('/api/store/revenuecat', { method: 'POST', headers: { authorization: 'rc' }, body: JSON.stringify(body) })
    assert.equal(res.status, 200)
    // The webhook answers before the statistics are sent.
    await new Promise((done) => setTimeout(done, 10))
  }
  return { app, sent, send }
}

test('a trial, its conversion with revenue in cents, and the analytics id of who agreed', async () => {
  const { sent, send } = await setup()
  const subscriber_attributes = { analytics_id: { value: 'abc', updated_at_ms: 1 }, $email: { value: 'x@example.com' } }
  await send({ period_type: 'TRIAL', price: 0, subscriber_attributes })
  await send({ type: 'RENEWAL', is_trial_conversion: true, price: 32.99, subscriber_attributes })
  assert.deepEqual(sent.map((e) => [e.name, e.profileId]), [['trial_started', 'abc'], ['trial_converted', 'abc'], ['revenue', 'abc']])
  assert.equal(sent[0].properties.plan, 'yearly')
  assert.equal(sent[2].properties.__revenue, 3299)
  assert.ok(!JSON.stringify(sent).includes('example.com'))
})

test('without consent purchases count without any id, a repeated webhook only once', async () => {
  const { sent, send } = await setup()
  const pack = { id: 'same', type: 'NON_RENEWING_PURCHASE', product_id: 'coins_250', entitlement_ids: null, price: 2.29 }
  await send(pack)
  await send(pack)
  assert.deepEqual(sent.map((e) => e.name), ['pack_bought', 'revenue'])
  assert.ok(!JSON.stringify(sent).includes('RCAnonymousID'))
})

test('cancellations carry the reason, refunds the negative amount, sandbox purchases are none', async () => {
  const { sent, send } = await setup()
  await send({ type: 'CANCELLATION', cancel_reason: 'UNSUBSCRIBE', price: 0 })
  await send({ type: 'CANCELLATION', product_id: 'box_1', entitlement_ids: null, cancel_reason: 'CUSTOMER_SUPPORT', price: -2.29 })
  await send({ environment: 'SANDBOX', price: 32.99 })
  assert.deepEqual(sent.map((e) => [e.name, e.properties.reason ?? e.properties.__revenue]), [
    ['subscription_cancelled', 'UNSUBSCRIBE'],
    ['pack_refunded', 'CUSTOMER_SUPPORT'],
    ['subscription_started', undefined],
  ])
  assert.equal(sent[1].properties.usd_cents, -229)
})

test('odd analytics fields or a broken OpenPanel never refuse a purchase', async (t) => {
  t.mock.method(console, 'error', () => undefined)
  const { app, send } = await setup(500)
  const { token, body } = await signUp(app)
  await send({ app_user_id: body.user.id, price: 'odd', subscriber_attributes: { analytics_id: 'odd' }, expiration_at_ms: Date.now() + 86_400_000 })
  const store = (await (await get(app, '/api/store', token)).json()) as { plus: { active: boolean } }
  assert.equal(store.plus.active, true)
})
