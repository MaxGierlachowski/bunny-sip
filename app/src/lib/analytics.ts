import { createAnalytics, describeDevice } from '@mxgi/app-kit/analytics'
import { useAnalyticsState } from '@mxgi/app-kit/native'
import * as Application from 'expo-application'
import * as Device from 'expo-device'
import { getLocales } from 'expo-localization'
import Storage from 'expo-sqlite/kv-store'
import { Platform } from 'react-native'

/**
 * Product analytics through the shared OpenPanel (docs/analytics.md lists every event). Opt-in: nothing leaves the phone
 * before the user agrees, and a "no" drops what was collected. Off in builds without EXPO_PUBLIC_ANALYTICS_URL
 * (development, tests, self-hosted builds). Never track drink amounts, body data, names or addresses.
 */
export const analytics = createAnalytics({
  url: process.env.EXPO_PUBLIC_ANALYTICS_URL,
  /** The "App" client of the Bunny Sip project in the shared OpenPanel: public, may only send events. */
  clientId: '7b0a52c6-3f0e-4c55-9d1c-5a2f1f7f6a01',
  storage: Storage,
  storageKey: 'bunny-sip-analytics',
  ...describeDevice({
    app: 'bunny-sip',
    release: `${Application.nativeApplicationVersion} (${Application.nativeBuildVersion})`,
    country: getLocales()[0]?.regionCode,
    os: Platform.OS === 'ios' ? 'ios' : 'android',
    osVersion: Device.osVersion,
    brand: Device.brand,
    model: Device.modelName,
  }),
})

export const { available: analyticsAvailable, track, setConsent } = analytics
export const useAnalytics = () => useAnalyticsState(analytics)
