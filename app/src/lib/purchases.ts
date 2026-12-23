import { Platform } from 'react-native'
import Purchases, { type CustomerInfo, type PurchasesPackage, type PurchasesStoreProduct } from 'react-native-purchases'
import { PLUS_ENTITLEMENT, PRODUCTS, type PlusStatus, type ProductId } from '@shared/index.ts'
import { PURCHASES } from './flags'

/**
 * RevenueCat (react-native-purchases 11): Plus subscription and the coin and box packs. The web build uses
 * purchases.web.ts, a fake with the same exports. Coins and boxes are credited by the server from RevenueCat's
 * webhooks, so this module only sells and reports the Plus entitlement.
 *
 * Keys: EXPO_PUBLIC_RC_TEST_KEY (Test Store, test builds), EXPO_PUBLIC_RC_IOS_KEY, EXPO_PUBLIC_RC_ANDROID_KEY (only in
 * the Play build, EXPO_PUBLIC_STORE=play). The GitHub APK has no key: Play Billing only works for Play installs.
 */
export type Plan = 'yearly' | 'monthly'
/** A Plus plan; `price` is the store's text, `value` its number (for the honest "save" badge). */
export type PlanOffer = { kind: 'plan'; plan: Plan; price: string; value: number; perMonth: string | null; trialDays: number; ref: unknown }
/** A coin or box pack; `price` is the store's text, `value` and `currency` its number (for per box prices and "best value"). */
export type ProductOffer = { kind: 'product'; id: ProductId; price: string; value: number; currency: string; ref: unknown }

const TEST_KEY = process.env.EXPO_PUBLIC_RC_TEST_KEY
const KEY =
  TEST_KEY ||
  (Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_RC_IOS_KEY : process.env.EXPO_PUBLIC_STORE === 'play' ? process.env.EXPO_PUBLIC_RC_ANDROID_KEY : undefined)

export const NO_PLUS: PlusStatus = { active: false, until: null, plan: null, trial: false }

/** False while purchases are off (flags.ts) and in the GitHub build without a test key. */
export const available = () => PURCHASES && !!KEY

/** Plus as the store sees it. */
export function plusFrom(info: CustomerInfo): PlusStatus {
  const plus = info.entitlements.active[PLUS_ENTITLEMENT]
  if (!plus) return NO_PLUS
  const id = plus.productPlanIdentifier ?? plus.productIdentifier
  return { active: true, until: plus.expirationDate, plan: /month/.test(id) ? 'monthly' : 'yearly', trial: plus.periodType === 'TRIAL', willRenew: plus.willRenew }
}

let configured = false

/** Configures the SDK once (anonymous until identify) and reports every Plus change. Never restores on its own. */
export function configure(onPlus: (status: PlusStatus) => void) {
  if (!PURCHASES || !KEY || configured) return
  configured = true
  Purchases.configure({ apiKey: KEY, ...(TEST_KEY && { dangerousSettings: { forceAllowTestStoreInReleaseBuilds: true } }) })
  Purchases.addCustomerInfoUpdateListener((info) => onPlus(plusFrom(info)))
}

/** Our account id while signed in to the official server, null otherwise (anonymous). */
export async function identify(userId: string | null) {
  if (!configured) return
  if (userId) await Purchases.logIn(userId)
  else if (!(await Purchases.isAnonymous())) await Purchases.logOut()
}

/** The id RevenueCat currently buys for (ours after identify, else an anonymous one). */
export async function appUserId(): Promise<string | null> {
  return configured ? Purchases.getAppUserID() : null
}

/** Lets the server connect renewals and cancellations to the analytics id. Only set with consent, null removes it. */
export async function setAnalyticsId(id: string | null) {
  if (configured) await Purchases.setAttributes({ analytics_id: id })
}

const DAYS = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 } as Record<string, number>

/** Free trial length of a subscription: the Play free phase or the App Store intro price of 0. */
function trialDays(product: PurchasesStoreProduct) {
  const free = product.defaultOption?.freePhase?.billingPeriod
  if (free) return free.value * (DAYS[free.unit] ?? 0)
  const intro = product.introPrice
  return intro && intro.price === 0 ? intro.periodNumberOfUnits * (DAYS[intro.periodUnit] ?? 0) : 0
}

const planOffer = (plan: Plan, pkg: PurchasesPackage | null): PlanOffer[] =>
  pkg
    ? [{ kind: 'plan', plan, price: pkg.product.priceString, value: pkg.product.price, perMonth: pkg.product.pricePerMonthString, trialDays: trialDays(pkg.product), ref: pkg }]
    : []

/**
 * Who already had a trial gets none on the App Store, but the product still shows it: ask StoreKit (Play's offer
 * already leaves the free phase out for them). Unknown counts as eligible, like the App Store's own sheet.
 */
async function withoutUsedTrials(offers: PlanOffer[]): Promise<PlanOffer[]> {
  const id = (o: PlanOffer) => (o.ref as PurchasesPackage).product.identifier
  const ids = offers.filter((o) => o.trialDays > 0).map(id)
  if (Platform.OS !== 'ios' || !ids.length) return offers
  const eligibility = await Purchases.checkTrialOrIntroductoryPriceEligibility(ids).catch(() => ({}) as Record<string, undefined>)
  const used = (o: PlanOffer) => eligibility[id(o)]?.status === Purchases.INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_INELIGIBLE
  return offers.map((o) => (used(o) ? { ...o, trialDays: 0 } : o))
}

/** Yearly and monthly from the current offering ($rc_annual, $rc_monthly), trials only where the user still has one. */
export async function plans(): Promise<PlanOffer[]> {
  const offering = (await Purchases.getOfferings()).current
  return withoutUsedTrials([...planOffer('yearly', offering?.annual ?? null), ...planOffer('monthly', offering?.monthly ?? null)])
}

/** The coin and box packs with their store prices. */
export async function products(): Promise<ProductOffer[]> {
  const found = await Purchases.getProducts(Object.keys(PRODUCTS), Purchases.PRODUCT_CATEGORY.NON_SUBSCRIPTION)
  return found.flatMap((p) => (p.identifier in PRODUCTS ? [{ kind: 'product' as const, id: p.identifier as ProductId, price: p.priceString, value: p.price, currency: p.currencyCode, ref: p }] : []))
}

const cancelled = (e: unknown) => (e as { code?: string })?.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR

/** Buys a plan or a pack. Resolves false when the user cancelled; other failures throw. */
export async function buy(offer: PlanOffer | ProductOffer): Promise<boolean> {
  try {
    if (offer.kind === 'plan') await Purchases.purchasePackage(offer.ref as PurchasesPackage)
    else await Purchases.purchaseStoreProduct(offer.ref as PurchasesStoreProduct)
    return true
  } catch (e) {
    if (cancelled(e)) return false
    throw e
  }
}

/** Restores store purchases (the "Restore" button only) and returns the Plus status. */
export async function restore(): Promise<PlusStatus> {
  return plusFrom(await Purchases.restorePurchases())
}

/** The store's subscription page, or null before the first purchase. */
export async function manageUrl(): Promise<string | null> {
  return (await Purchases.getCustomerInfo()).managementURL
}
