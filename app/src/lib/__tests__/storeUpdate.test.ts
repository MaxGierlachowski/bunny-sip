import { Linking, Platform } from 'react-native'
import * as Application from 'expo-application'
import { findStoreUpdate, isNewerVersion, isSnoozed, updateSource, withAsked, type UpdateOffer } from '../storeUpdate'
import { findPlayUpdate } from '../playUpdate'

jest.mock('expo-application', () => ({
  ApplicationReleaseType: { UNKNOWN: 0, SIMULATOR: 1, ENTERPRISE: 2, DEVELOPMENT: 3, AD_HOC: 4, APP_STORE: 5 },
  nativeApplicationVersion: '0.2.0',
  nativeBuildVersion: '40',
  getIosApplicationReleaseTypeAsync: jest.fn(),
  getAppleStoreEnvironmentAsync: jest.fn(),
}))
jest.mock('expo-device', () => ({ osVersion: '18.5' }))
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'de', regionCode: 'DE' }] }))
jest.mock('../playUpdate', () => ({ findPlayUpdate: jest.fn() }))

const { APP_STORE, DEVELOPMENT, SIMULATOR, AD_HOC } = Application.ApplicationReleaseType
const DAY = 24 * 60 * 60_000
const platform = Platform.OS

function installedFrom(environment: Application.AppleAppStoreEnvironment, type = APP_STORE) {
  jest.mocked(Application.getIosApplicationReleaseTypeAsync).mockResolvedValue(type)
  jest.mocked(Application.getAppleStoreEnvironmentAsync).mockResolvedValue(environment)
}
function answer(body: unknown, ok = true) {
  const fetch = jest.fn(async () => ({ ok, status: ok ? 200 : 404, json: async () => body }) as Response)
  globalThis.fetch = fetch as typeof globalThis.fetch
  return fetch
}

beforeEach(() => {
  jest.clearAllMocks()
  Platform.OS = 'ios'
  jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true)
})
afterEach(() => {
  Platform.OS = platform
  delete process.env.EXPO_PUBLIC_STORE
})

test.each([
  ['0.2.1', '0.2.0', true],
  ['0.10.0', '0.9.9', true],
  ['1', '0.9', true],
  ['1.0', '1.0.0', false],
  ['0.2.0', '0.2.0', false],
  ['0.1.9', '0.2.0', false],
  ['41', '40', true],
  ['100', '99', true],
  ['40', '41', false],
  ['undefined', '40', false],
  ['1.0-beta', '0.9', false],
  ['41', '', false],
])('%s newer than %s: %s', (candidate, current, newer) => expect(isNewerVersion(candidate, current)).toBe(newer))

test('iOS source: TestFlight is the sandbox, everything without an App Store signature is nothing', async () => {
  installedFrom('production')
  expect(await updateSource()).toBe('app-store')
  installedFrom('sandbox')
  expect(await updateSource()).toBe('testflight')
  installedFrom(null)
  expect(await updateSource()).toBeNull()
  for (const type of [DEVELOPMENT, SIMULATOR, AD_HOC]) {
    installedFrom('sandbox', type)
    expect(await updateSource()).toBeNull()
  }
})

test('Android source: only the Play build, never the GitHub APK with its own updater', async () => {
  Platform.OS = 'android'
  expect(await updateSource()).toBeNull()
  expect(await findStoreUpdate()).toBeNull()
  expect(findPlayUpdate).not.toHaveBeenCalled()
  process.env.EXPO_PUBLIC_STORE = 'play'
  expect(await updateSource()).toBe('play')
})

test('Play: an available update is offered, a downloaded one asks for the restart', async () => {
  Platform.OS = 'android'
  process.env.EXPO_PUBLIC_STORE = 'play'
  jest.mocked(findPlayUpdate).mockResolvedValue({ state: 'available', versionCode: '5' })
  expect(await findStoreUpdate()).toEqual({ kind: 'play', version: '5' })
  jest.mocked(findPlayUpdate).mockResolvedValue({ state: 'downloaded', versionCode: '5' })
  expect(await findStoreUpdate()).toEqual({ kind: 'restart', version: '5' })
  jest.mocked(findPlayUpdate).mockResolvedValue(null)
  expect(await findStoreUpdate()).toBeNull()
})

test('App Store: asks the storefront of the region, an unpublished app has no update', async () => {
  installedFrom('production')
  const fetch = answer({ resultCount: 0, results: [] })
  expect(await findStoreUpdate()).toBeNull()
  expect(fetch).toHaveBeenCalledWith('https://itunes.apple.com/lookup?bundleId=io.mxgi.bunnysip&country=de')
  answer({ results: [{ version: '0.3.0', minimumOsVersion: '16.4' }] })
  expect(await findStoreUpdate()).toEqual({ kind: 'app-store', version: '0.3.0' })
  answer({ results: [{ version: '0.2.0', minimumOsVersion: '16.4' }] })
  expect(await findStoreUpdate()).toBeNull()
})

test('App Store: a version this iOS cannot run is not offered', async () => {
  installedFrom('production')
  answer({ results: [{ version: '0.3.0', minimumOsVersion: '26.0' }] })
  expect(await findStoreUpdate()).toBeNull()
})

test('TestFlight: compares build numbers, needs the TestFlight app', async () => {
  installedFrom('sandbox')
  answer({ build: 41 })
  expect(await findStoreUpdate()).toEqual({ kind: 'testflight', version: '41' })
  answer({ build: 40 })
  expect(await findStoreUpdate()).toBeNull()
  answer({})
  expect(await findStoreUpdate()).toBeNull()
  answer({}, false)
  await expect(findStoreUpdate()).rejects.toThrow('404')
  jest.mocked(Linking.canOpenURL).mockResolvedValue(false)
  const fetch = answer({ build: 41 })
  expect(await findStoreUpdate()).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
})

test('"Later" keeps one version quiet for a day, a newer version still asks', () => {
  const offer: UpdateOffer = { kind: 'testflight', version: '41' }
  const asked = withAsked({}, offer, 1000)
  expect(isSnoozed({}, offer, 1000)).toBe(false)
  expect(isSnoozed(asked, offer, 1000 + DAY - 1)).toBe(true)
  expect(isSnoozed(asked, offer, 1000 + DAY)).toBe(false)
  expect(isSnoozed(asked, { ...offer, version: '42' }, 2000)).toBe(false)
  // The restart after a Play download is a question of its own, with or without a version.
  const restart = withAsked({}, { kind: 'restart', version: '' }, 1000)
  expect(isSnoozed(restart, { kind: 'restart', version: '5' }, 2000)).toBe(true)
  expect(isSnoozed(restart, { kind: 'play', version: '5' }, 2000)).toBe(false)
  // Old entries go; a clock that was set back does not silence updates for longer than a day.
  expect(withAsked(asked, { ...offer, version: '42' }, 1000 + DAY)).toEqual({ 'testflight:42': 1000 + DAY })
  expect(isSnoozed({ 'testflight:41': 5 * DAY }, offer, DAY)).toBe(false)
})
