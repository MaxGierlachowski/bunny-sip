import * as Application from 'expo-application'
import * as Device from 'expo-device'
import { getLocales } from 'expo-localization'
import { Linking, Platform } from 'react-native'
import { findPlayUpdate } from './playUpdate'

/**
 * Newer versions of store builds (docs/updates.md). The GitHub APK has its own updater (appUpdate.ts), so it has no
 * source here and never shows a second prompt.
 */
const APP_ID = '6849896880'
const BUNDLE_ID = 'io.mxgi.bunnysip'
const TESTFLIGHT_BUILD = 'https://raw.githubusercontent.com/MaxGierlachowski/bunny-sip/testflight/testflight.json'
const DAY_MS = 24 * 60 * 60_000

export type UpdateSource = 'play' | 'app-store' | 'testflight'
/** `restart` is a Play update that is downloaded and only needs a restart. */
export type UpdateOffer = { kind: UpdateSource | 'restart'; version: string }

/** Where this copy was installed from, null when no store updates it (GitHub APK, development, ad hoc, web). */
export async function updateSource(): Promise<UpdateSource | null> {
  if (Platform.OS === 'android') return process.env.EXPO_PUBLIC_STORE === 'play' ? 'play' : null
  if (Platform.OS !== 'ios') return null
  // The release type is the same for TestFlight and the App Store; Apple's signed app transaction tells them apart.
  if ((await Application.getIosApplicationReleaseTypeAsync()) !== Application.ApplicationReleaseType.APP_STORE) return null
  const environment = await Application.getAppleStoreEnvironmentAsync()
  if (environment === 'production') return 'app-store'
  return environment === 'sandbox' ? 'testflight' : null
}

/** Compares dotted versions by number: 1.10 is newer than 1.9, 1.0 equals 1. Anything else is never newer. */
export function isNewerVersion(candidate: string, current: string) {
  if (![candidate, current].every((v) => /^\d+(\.\d+)*$/.test(v))) return false
  const [a, b] = [candidate, current].map((v) => v.split('.').map(Number))
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0)
    if (difference) return difference > 0
  }
  return false
}

async function getJson(url: string) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} answered ${res.status}`)
  return res.json()
}

/** The live App Store version. An app that is not published (in this country) has no result. */
async function findAppStoreUpdate(): Promise<UpdateOffer | null> {
  const region = getLocales()[0]?.regionCode
  const country = region && /^[A-Z]{2}$/i.test(region) ? `&country=${region.toLowerCase()}` : ''
  const live = (await getJson(`https://itunes.apple.com/lookup?bundleId=${BUNDLE_ID}${country}`)).results?.[0]
  if (!live || !isNewerVersion(String(live.version), Application.nativeApplicationVersion ?? '')) return null
  // The new version may need a newer iOS than this iPhone has.
  if (isNewerVersion(String(live.minimumOsVersion), Device.osVersion ?? '')) return null
  return { kind: 'app-store', version: String(live.version) }
}

/** The newest TestFlight build, published by ios.yml once testers can install it. */
async function findTestFlightUpdate(): Promise<UpdateOffer | null> {
  // Without the TestFlight app (App Review has the same sandbox environment) the prompt would lead nowhere.
  if (!(await Linking.canOpenURL('itms-beta://'))) return null
  const build = String((await getJson(TESTFLIGHT_BUILD)).build)
  return isNewerVersion(build, Application.nativeBuildVersion ?? '') ? { kind: 'testflight', version: build } : null
}

/** The update to offer, or null. Rejects when offline or the store does not answer. */
export async function findStoreUpdate(): Promise<UpdateOffer | null> {
  const source = await updateSource()
  if (source === 'app-store') return findAppStoreUpdate()
  if (source === 'testflight') return findTestFlightUpdate()
  if (source !== 'play') return null
  const update = await findPlayUpdate()
  return update && { kind: update.state === 'downloaded' ? 'restart' : 'play', version: update.versionCode }
}

/** The page that installs an iOS update: a universal link of the TestFlight app or the App Store. */
export const updateUrl = (kind: 'app-store' | 'testflight') =>
  kind === 'testflight' ? `https://testflight.apple.com/v1/app/${APP_ID}` : `https://apps.apple.com/app/id${APP_ID}`

/** When each version was last offered. */
export type Asked = Record<string, number>
// Play does not always name the version of a finished download, and there is only ever one.
const askedKey = ({ kind, version }: UpdateOffer) => (kind === 'restart' ? kind : `${kind}:${version}`)
const recent = (at: number | undefined, now: number) => at !== undefined && Math.abs(now - at) < DAY_MS

/** "Later" (or an update that was started but not finished) keeps the same version quiet for a day. */
export const isSnoozed = (asked: Asked, offer: UpdateOffer, now = Date.now()) => recent(asked[askedKey(offer)], now)

/** Notes that the offer was shown and drops entries that no longer matter. */
export const withAsked = (asked: Asked, offer: UpdateOffer, now = Date.now()): Asked => ({
  ...Object.fromEntries(Object.entries(asked).filter(([, at]) => recent(at, now))),
  [askedKey(offer)]: now,
})
