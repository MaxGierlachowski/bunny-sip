// Creates the in-app products of shared/shop.ts and the Plus subscription in Google Play as they are in App Store
// Connect: same ids, texts and euro prices, other currencies converted by Google. Existing products are left alone, so a
// price is never changed here. --deactivate takes all of them off sale, --activate puts them back (docs/purchases.md).
// Without an option it only prints both stores.
// Needs ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 and PLAY_SERVICE_ACCOUNT_JSON. Node 24: node store/scripts/play-products.mjs
import { createPrivateKey, createSign, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { PRODUCTS } from '../../shared/shop.ts'

const create = process.argv.includes('--create')
const sell = process.argv.includes('--activate') ? true : process.argv.includes('--deactivate') ? false : null
const app = JSON.parse(readFileSync(new URL('../../app/app.json', import.meta.url), 'utf8')).expo
const LOCALES = ['de-DE', 'en-US']
/** Base plan on Play → subscription in the App Store. */
const PLANS = { yearly: { apple: 'plus_yearly', period: 'P1Y' }, monthly: { apple: 'plus_monthly', period: 'P1M' } }
const TRIALS = { ONE_WEEK: 'P7D' }
/** Google converts from a price without tax; the App Store price is the German one with 19 %. */
const VAT = 1.19

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
const now = Math.floor(Date.now() / 1000)

async function call(method, url, auth, body) {
  const res = await fetch(url, { method, headers: { Authorization: auth, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })
  if (res.status === 404 && method === 'GET') return null
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${await res.text()}`)
  const text = await res.text()
  return text ? JSON.parse(text) : null
}

// App Store Connect
const ascBody = `${b64({ alg: 'ES256', kid: process.env.ASC_KEY_ID, typ: 'JWT' })}.${b64({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1200, aud: 'appstoreconnect-v1' })}`
const ascAuth = `Bearer ${ascBody}.${sign('sha256', Buffer.from(ascBody), { key: createPrivateKey(process.env.ASC_KEY_P8), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
const asc = (path) => call('GET', `https://api.appstoreconnect.apple.com/${path}`, ascAuth)

/** The German price that counts today. */
function euros(answer, type, id) {
  const today = new Date().toISOString().slice(0, 10)
  const current = (answer?.data ?? [])
    .filter((p) => !p.attributes.startDate || p.attributes.startDate <= today)
    .filter((p) => !p.attributes.endDate || p.attributes.endDate > today)
    .sort((a, b) => (b.attributes.startDate ?? '').localeCompare(a.attributes.startDate ?? ''))[0]
  const point = answer?.included?.find((i) => i.type === type && Object.values(current?.relationships ?? {}).some((r) => r.data?.id === i.id))
  if (!point) throw new Error(`${id}: no German price in App Store Connect`)
  return point.attributes.customerPrice
}
const texts = (answer, id) =>
  LOCALES.map((locale) => {
    const text = answer.data.find((l) => l.attributes.locale === locale)?.attributes
    if (!text) throw new Error(`${id}: no ${locale} text in App Store Connect`)
    return { languageCode: locale, title: text.name, description: text.description }
  })

const appId = (await asc(`v1/apps?filter[bundleId]=${app.ios.bundleIdentifier}`)).data[0].id
const iaps = (await asc(`v1/apps/${appId}/inAppPurchasesV2?limit=200`)).data
const packs = []
for (const id of Object.keys(PRODUCTS)) {
  const iap = iaps.find((i) => i.attributes.productId === id)
  if (!iap) throw new Error(`${id} is missing in App Store Connect`)
  const prices = await asc(`v1/inAppPurchasePriceSchedules/${iap.id}/manualPrices?filter[territory]=DEU&include=inAppPurchasePricePoint&limit=200`)
  packs.push({ id, price: euros(prices, 'inAppPurchasePricePoints', id), listings: texts(await asc(`v2/inAppPurchases/${iap.id}/inAppPurchaseLocalizations`), id) })
}
const groups = await asc(`v1/apps/${appId}/subscriptionGroups?include=subscriptions&limit=50`)
const plans = []
for (const [id, { apple, period }] of Object.entries(PLANS)) {
  const sub = groups.included?.find((s) => s.type === 'subscriptions' && s.attributes.productId === apple)
  if (!sub) throw new Error(`${apple} is missing in App Store Connect`)
  const prices = await asc(`v1/subscriptions/${sub.id}/prices?filter[territory]=DEU&include=subscriptionPricePoint&limit=200`)
  const offers = (await asc(`v1/subscriptions/${sub.id}/introductoryOffers?limit=200`)).data
  const free = offers.find((o) => o.attributes.offerMode === 'FREE_TRIAL')?.attributes.duration
  plans.push({ id, period, price: euros(prices, 'subscriptionPricePoints', apple), trial: free, listings: texts(await asc(`v1/subscriptions/${sub.id}/subscriptionLocalizations`), apple) })
}
console.log('App Store:')
for (const p of [...packs, ...plans]) console.log(`  ${p.id}: ${p.price} EUR${p.trial ? `, free trial ${p.trial}` : ''} | ${p.listings.map((l) => `${l.title}: ${l.description}`).join(' | ')}`)

// Google Play
const account = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT_JSON)
const claims = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: account.token_uri, iat: now, exp: now + 3600 })}`
const assertion = `${claims}.${createSign('RSA-SHA256').update(claims).sign(account.private_key, 'base64url')}`
const grant = await fetch(account.token_uri, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) })
if (!grant.ok) throw new Error(`token: ${grant.status}`)
const playAuth = `Bearer ${(await grant.json()).access_token}`
const play = (method, path, body) => call(method, `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${app.android.package}/${path}`, playAuth, body)

const german = (configs) => {
  const price = configs?.find((c) => c.regionCode === 'DE')?.price
  return price ? `${price.units ?? 0}.${String(Math.round((price.nanos ?? 0) / 1e7)).padStart(2, '0')} ${price.currencyCode}` : 'no German price'
}
async function show() {
  console.log('Google Play:')
  for (const p of (await play('GET', 'oneTimeProducts'))?.oneTimeProducts ?? [])
    for (const o of p.purchaseOptions) console.log(`  ${p.productId}: ${german(o.regionalPricingAndAvailabilityConfigs)}, ${o.state}, ${o.regionalPricingAndAvailabilityConfigs.length} regions`)
  for (const s of (await play('GET', 'subscriptions'))?.subscriptions ?? [])
    for (const b of s.basePlans ?? []) {
      const offers = (await play('GET', `subscriptions/${s.productId}/basePlans/${b.basePlanId}/offers`))?.subscriptionOffers ?? []
      console.log(`  ${s.productId}:${b.basePlanId}: ${german(b.regionalConfigs)}, ${b.state}, ${b.regionalConfigs.length} regions${offers.map((o) => `, offer ${o.offerId} ${o.phases[0].duration} ${o.state}`).join('')}`)
    }
}

const money = (currencyCode, amount) => {
  const cents = Math.round(Number(amount) * 100)
  return { currencyCode, units: String(Math.floor(cents / 100)), nanos: (cents % 100) * 1e7 }
}
/** Prices of every Play region: the exact euro price in the euro countries, Google's conversion elsewhere. */
async function regions(price) {
  const converted = await play('POST', 'pricing:convertRegionPrices', { price: money('EUR', Number(price) / VAT) })
  return {
    version: converted.regionVersion.version,
    prices: Object.values(converted.convertedRegionPrices).map((r) => ({ regionCode: r.regionCode, price: r.price.currencyCode === 'EUR' ? money('EUR', price) : r.price })),
    other: { usdPrice: converted.convertedOtherRegionsPrice.usdPrice, eurPrice: money('EUR', price) },
  }
}

await show()
if (create) {
  for (const { id, price, listings } of packs) {
    let product = await play('GET', `oneTimeProducts/${id}`)
    if (!product) {
      const { version, prices, other } = await regions(price)
      product = await play('PATCH', `onetimeproducts/${id}?allowMissing=true&updateMask=listings,purchaseOptions&regionsVersion.version=${version}`, {
        packageName: app.android.package,
        productId: id,
        listings,
        purchaseOptions: [
          {
            purchaseOptionId: 'buy',
            buyOption: { legacyCompatible: true },
            regionalPricingAndAvailabilityConfigs: prices.map((p) => ({ ...p, availability: 'AVAILABLE' })),
            newRegionsConfig: { ...other, availability: 'AVAILABLE' },
          },
        ],
      })
      console.log(`✓ created ${id}`)
    }
    const requests = product.purchaseOptions
      .filter((o) => o.state === 'DRAFT')
      .map((o) => ({ activatePurchaseOptionRequest: { packageName: app.android.package, productId: id, purchaseOptionId: o.purchaseOptionId } }))
    if (requests.length) await play('POST', `oneTimeProducts/${id}/purchaseOptions:batchUpdateStates`, { requests })
  }

  let plus = await play('GET', 'subscriptions/plus')
  if (!plus) {
    const basePlans = []
    let version
    for (const { id, period, price } of plans) {
      const converted = await regions(price)
      version = converted.version
      basePlans.push({
        basePlanId: id,
        autoRenewingBasePlanType: { billingPeriodDuration: period, resubscribeState: 'RESUBSCRIBE_STATE_ACTIVE', legacyCompatible: id === 'yearly' },
        regionalConfigs: converted.prices.map((p) => ({ ...p, newSubscriberAvailability: true })),
        otherRegionsConfig: { ...converted.other, newSubscriberAvailability: true },
      })
    }
    const listings = plans[0].listings.map((l) => ({ ...l, title: 'Bunny Sip Plus' }))
    plus = await play('POST', `subscriptions?productId=plus&regionsVersion.version=${version}`, { packageName: app.android.package, productId: 'plus', listings, basePlans })
    console.log('✓ created plus')
  }
  for (const b of plus.basePlans.filter((b) => b.state === 'DRAFT')) await play('POST', `subscriptions/plus/basePlans/${b.basePlanId}:activate`, {})
  for (const { id, trial } of plans.filter((p) => p.trial)) {
    const path = `subscriptions/plus/basePlans/${id}/offers`
    const plan = plus.basePlans.find((b) => b.basePlanId === id)
    let offer = await play('GET', `${path}/trial`)
    if (!offer) {
      if (!TRIALS[trial]) throw new Error(`trial length ${trial} is not mapped`)
      const { version } = await regions(plans[0].price)
      const codes = plan.regionalConfigs.map((c) => c.regionCode)
      offer = await play('POST', `${path}?offerId=trial&regionsVersion.version=${version}`, {
        packageName: app.android.package,
        productId: 'plus',
        basePlanId: id,
        offerId: 'trial',
        phases: [{ recurrenceCount: 1, duration: TRIALS[trial], regionalConfigs: codes.map((regionCode) => ({ regionCode, free: {} })), otherRegionsConfig: { free: {} } }],
        targeting: { acquisitionRule: { scope: { thisSubscription: {} } } },
        regionalConfigs: codes.map((regionCode) => ({ regionCode, newSubscriberAvailability: true })),
        otherRegionsConfig: { otherRegionsNewSubscriberAvailability: true },
      })
      console.log(`✓ created the free trial of ${id}`)
    }
    if (offer.state === 'DRAFT') await play('POST', `${path}/trial:activate`, {})
  }
  await show()
}

/** Puts every pack and Plus plan on sale or takes them off; texts, prices and the trial stay. */
if (sell !== null) {
  const [verb, target] = sell ? ['activate', 'ACTIVE'] : ['deactivate', 'INACTIVE']
  for (const { productId, purchaseOptions } of (await play('GET', 'oneTimeProducts'))?.oneTimeProducts ?? []) {
    const requests = purchaseOptions
      .filter((o) => o.state !== target)
      .map((o) => ({ [`${verb}PurchaseOptionRequest`]: { packageName: app.android.package, productId, purchaseOptionId: o.purchaseOptionId } }))
    if (requests.length) await play('POST', `oneTimeProducts/${productId}/purchaseOptions:batchUpdateStates`, { requests })
  }
  for (const s of (await play('GET', 'subscriptions'))?.subscriptions ?? [])
    for (const b of (s.basePlans ?? []).filter((b) => b.state !== target)) await play('POST', `subscriptions/${s.productId}/basePlans/${b.basePlanId}:${verb}`, {})
  await show()
}
