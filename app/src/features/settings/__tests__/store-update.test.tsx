import type { UpdateOffer } from '@mxgi/app-kit/updates'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useSegments } from 'expo-router'
import { AppState } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useOpenSheets } from '@/components/ui/sheet'
import { storeUpdater } from '@/lib/storeUpdate'
import { useApp } from '@/store'
import { StoreUpdatePrompt } from '../store-update'

jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined } }))
jest.mock('expo-router', () => ({ useSegments: jest.fn() }))
// When to ask and what an update is has its tests in app-kit. Here: the moment and the sheet of this app.
jest.mock('@/lib/storeUpdate', () => {
  let state: { waiting: unknown; asking: unknown } = { waiting: null, asking: null }
  const listeners = new Set<() => void>()
  const set = (next: typeof state) => {
    state = next
    listeners.forEach((listener) => listener())
  }
  return {
    storeUpdater: {
      getState: () => state,
      subscribe: (listener: () => void) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      check: jest.fn(async () => undefined),
      downloaded: jest.fn(async () => undefined),
      present: jest.fn(async () => set({ waiting: null, asking: state.waiting })),
      dismiss: jest.fn(() => set({ ...state, asking: null })),
      accept: jest.fn(async () => true),
      found: (offer: unknown) => set({ waiting: offer, asking: null }),
    },
  }
})

const updater = jest.mocked(storeUpdater) as unknown as jest.Mocked<typeof storeUpdater> & { found: (offer: UpdateOffer | null) => void }
const testflight: UpdateOffer = { kind: 'page', source: 'testflight', key: 'a', version: '0.3.0', build: '41', urls: ['itms-beta://'] }
const segments = (...value: string[]) => jest.mocked(useSegments).mockReturnValue(value as never)
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 1900)))
const show = () =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <StoreUpdatePrompt />
    </SafeAreaProvider>,
  )

beforeEach(async () => {
  jest.clearAllMocks()
  AppState.currentState = 'active'
  segments('(tabs)')
  await act(() => {
    useApp.setState({ onboarded: true })
    useOpenSheets.setState(0, true)
    updater.found(null)
  })
})

test('"Update" slides the sheet away and accepts the offer', async () => {
  await show()
  expect(updater.check).toHaveBeenCalledTimes(1)
  await act(() => updater.found(testflight))
  await settle()
  expect(screen.getByText('Bunny Sip 0.3.0 (41) is waiting for you in TestFlight.')).toBeTruthy()
  await fireEvent.press(screen.getByText('Update'))
  await waitFor(() => expect(updater.accept).toHaveBeenCalledWith(testflight))
  expect(screen.queryByText('Update available')).toBeNull()
})

test('"Later" only closes it, a finished download asks for a restart', async () => {
  await show()
  await act(() => updater.found({ ...testflight, kind: 'restart', source: 'play' }))
  await settle()
  expect(screen.getByText('Restart')).toBeTruthy()
  await fireEvent.press(screen.getByText('Later'))
  await waitFor(() => expect(screen.queryByText('Update downloaded')).toBeNull())
  expect(updater.accept).not.toHaveBeenCalled()
})

test('waits while a sheet, a form or the onboarding is open', async () => {
  await act(() => useOpenSheets.setState(1, true))
  await show()
  await act(() => updater.found(testflight))
  await settle()
  expect(updater.present).not.toHaveBeenCalled()
  segments('drink')
  await act(() => useOpenSheets.setState(0, true))
  await settle()
  expect(updater.present).not.toHaveBeenCalled()
  segments('(tabs)')
  await act(() => useApp.setState({ onboarded: false }))
  await settle()
  expect(updater.present).not.toHaveBeenCalled()
  await act(() => useApp.setState({ onboarded: true }))
  await settle()
  expect(screen.getByText('Update available')).toBeTruthy()
}, 15_000)
