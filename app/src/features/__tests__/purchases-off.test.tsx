import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { Linking } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { BurrowScreen } from '@/features/burrow/burrow-screen'
import { openPlus, quickAddUnlocked, usePlusStore } from '@/features/plus/state'
import { WeeklyUpsell } from '@/features/plus/upsell-card'
import { PlusSection } from '@/features/settings/PlusSection'
import { SettingsScreen } from '@/features/settings/SettingsScreen'
import { TodayScreen } from '@/features/today/today-screen'
import * as purchases from '@/lib/purchases'
import { useApp } from '@/store'

// The default build: purchases are off (lib/flags.ts).
jest.mock('@/lib/flags', () => ({ PURCHASES: false }))
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
  IosAuthorizationStatus: {},
  AndroidImportance: {},
}))
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: () => true },
  useIsFocused: () => true,
}))
jest.mock('@/lib/toast', () => ({ toast: Object.assign(jest.fn(), { dismiss: jest.fn() }), undoToast: jest.fn(() => 'undo-id') }))
jest.mock('react-native-gesture-handler', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  const passthrough = ({ children }: { children: ReactNode }) => children
  return {
    GestureHandlerRootView: View,
    GestureDetector: passthrough,
    Directions: { LEFT: 2, RIGHT: 1 },
    useFlingGesture: () => ({}),
    usePanGesture: () => ({}),
    useSimultaneousGestures: () => ({}),
    Gesture: new Proxy({}, { get: () => () => new Proxy({}, { get: (_, __, self) => () => self }) }),
  }
})
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => ({ __esModule: true, default: ({ children }: { children: ReactNode }) => children }))

const initial = useApp.getState()
const plusStatus = (active: boolean) => ({ device: { active, until: null, plan: active ? ('yearly' as const) : null, trial: false } })
const PLUS = /\bplus\b|mystery|legendary|\bshop\b/i

beforeEach(() => {
  jest.clearAllMocks()
  usePlusStore.setState({ ...plusStatus(false), upsell: null })
  useApp.setState({ ...initial, entries: [], onboarded: true, store: null, settings: { ...initial.settings, bunnyName: 'Hops' } })
})

const show = (ui: ReactNode) =>
  render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>{ui}</SafeAreaProvider>)

test('nothing is sold and Plus cannot be opened', () => {
  expect(purchases.available()).toBe(false)
  openPlus('settings')
  expect(router.push).not.toHaveBeenCalled()
})

test('Burrow and Settings show no trace of Plus or the shop', async () => {
  await show(<BurrowScreen />)
  expect(screen.getByText('Wardrobe')).toBeOnTheScreen()
  expect(screen.queryAllByText(PLUS)).toHaveLength(0)
  expect(screen.queryAllByLabelText(PLUS)).toHaveLength(0)
  await screen.unmount()
  await show(<PlusSection />)
  expect(screen.queryAllByText(/./)).toHaveLength(0)
})

test('Today has no bonus trail, no upsell and no emote hint', async () => {
  await show(<TodayScreen />)
  await fireEvent.press(screen.getByRole('button', { name: 'Tap Hops' }))
  expect(screen.queryByText('Bonus trail')).toBeNull()
  expect(screen.queryByText('Wink, kiss and wave')).toBeNull()
  await screen.unmount()
  await show(<WeeklyUpsell weekKey="2026-12-07" dayKey="2026-12-13" success />)
  expect(screen.queryAllByText(/./)).toHaveLength(0)
})

test('who already has Plus keeps it, without the shop; quick add is free for all', async () => {
  expect(quickAddUnlocked()).toBe(true)
  await act(async () => usePlusStore.setState(plusStatus(true)))
  await show(<BurrowScreen />)
  expect(screen.getByText('Drink buddy')).toBeOnTheScreen()
  expect(screen.queryByText('Coins and mystery boxes')).toBeNull()
  await screen.unmount()
  await show(<PlusSection />)
  expect(screen.getByText('Plus yearly is active')).toBeOnTheScreen()
  expect(screen.queryByText('Coins and mystery boxes')).toBeNull()
})

test('Settings link privacy, terms and the imprint, with no trace of Plus', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
  await show(<SettingsScreen />)
  expect(screen.queryAllByText(PLUS)).toHaveLength(0)
  for (const name of ['Privacy', 'Terms', 'Imprint']) await fireEvent.press(screen.getByRole('button', { name }))
  expect(open.mock.calls.map(([url]) => url)).toEqual([
    'https://maxgierlachowski.github.io/bunny-sip/privacy.html',
    'https://maxgierlachowski.github.io/bunny-sip/terms.html',
    'https://maxgierlachowski.github.io/bunny-sip/imprint.html',
  ])
})
