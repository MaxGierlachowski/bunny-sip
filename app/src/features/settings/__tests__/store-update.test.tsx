import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useSegments } from 'expo-router'
import { Linking } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useOpenSheets } from '@/components/ui/sheet'
import { onPlayUpdateDownloaded, restartIntoPlayUpdate, startPlayUpdate } from '@/lib/playUpdate'
import { findStoreUpdate } from '@/lib/storeUpdate'
import { useApp } from '@/store'
import { startStoreUpdates, StoreUpdatePrompt, useAskedUpdates, useUpdateOffer } from '../store-update'

jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined } }))
jest.mock('expo-router', () => ({ useSegments: jest.fn() }))
jest.mock('@/lib/storeUpdate', () => ({ ...jest.requireActual('@/lib/storeUpdate'), findStoreUpdate: jest.fn() }))
jest.mock('@/lib/playUpdate', () => ({
  startPlayUpdate: jest.fn(async () => undefined),
  restartIntoPlayUpdate: jest.fn(async () => undefined),
  onPlayUpdateDownloaded: jest.fn(() => () => undefined),
}))

const segments = (...value: string[]) => jest.mocked(useSegments).mockReturnValue(value as never)
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 1000)))
const show = () =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <StoreUpdatePrompt />
    </SafeAreaProvider>,
  )

let stop = () => {}
const start = async () => {
  await act(async () => {
    stop = startStoreUpdates()
  })
}

beforeEach(async () => {
  jest.clearAllMocks()
  segments('(tabs)')
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
  await act(() => {
    useApp.setState({ onboarded: true })
    useOpenSheets.setState(0, true)
    useUpdateOffer.setState({ offer: null })
    useAskedUpdates.setState({ asked: {} })
  })
})
afterEach(() => stop())

test('TestFlight: "Update" opens TestFlight, the same build does not ask again', async () => {
  jest.mocked(findStoreUpdate).mockResolvedValue({ kind: 'testflight', version: '41' })
  await show()
  await start()
  await settle()
  expect(screen.getByText('Update available')).toBeTruthy()
  await fireEvent.press(screen.getByText('Update'))
  await waitFor(() => expect(Linking.openURL).toHaveBeenCalledWith('https://testflight.apple.com/v1/app/6849896880'))
  stop()
  await start()
  await settle()
  expect(screen.queryByText('Update available')).toBeNull()
})

test('"Later" opens nothing', async () => {
  jest.mocked(findStoreUpdate).mockResolvedValue({ kind: 'app-store', version: '0.3.0' })
  await show()
  await start()
  await settle()
  await fireEvent.press(screen.getByText('Later'))
  await waitFor(() => expect(screen.queryByText('Update available')).toBeNull())
  expect(Linking.openURL).not.toHaveBeenCalled()
  expect(useAskedUpdates.getState().asked).toHaveProperty(['app-store:0.3.0'])
})

test('waits while a sheet, a form or the onboarding is open', async () => {
  jest.mocked(findStoreUpdate).mockResolvedValue({ kind: 'testflight', version: '41' })
  useOpenSheets.setState(1, true)
  const view = await show()
  await start()
  await settle()
  expect(screen.queryByText('Update available')).toBeNull()
  segments('drink')
  await act(() => useOpenSheets.setState(0, true))
  await settle()
  expect(screen.queryByText('Update available')).toBeNull()
  expect(useAskedUpdates.getState().asked).toEqual({})
  segments('(tabs)')
  await act(() => useApp.setState({ onboarded: false }))
  await settle()
  expect(screen.queryByText('Update available')).toBeNull()
  await act(() => useApp.setState({ onboarded: true }))
  await settle()
  expect(screen.getByText('Update available')).toBeTruthy()
  await view.unmount()
})

test('Play: Google shows its own dialog, the finished download asks for a restart', async () => {
  jest.mocked(findStoreUpdate).mockResolvedValue({ kind: 'play', version: '5' })
  await show()
  await start()
  await settle()
  expect(startPlayUpdate).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('Update available')).toBeNull()
  await act(async () => jest.mocked(onPlayUpdateDownloaded).mock.lastCall![0]())
  await settle()
  await fireEvent.press(screen.getByText('Restart'))
  await waitFor(() => expect(restartIntoPlayUpdate).toHaveBeenCalledTimes(1))
})

test('errors stay silent', async () => {
  jest.mocked(findStoreUpdate).mockRejectedValue(new Error('offline'))
  await show()
  await start()
  await settle()
  expect(screen.queryByText('Update available')).toBeNull()
})
