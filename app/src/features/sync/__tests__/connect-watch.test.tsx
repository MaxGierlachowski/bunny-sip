import { fireEvent, render, screen } from '@testing-library/react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useAuth } from '@/lib/auth'
import { ConnectWatchScreen } from '../ConnectWatchScreen'

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('sonner-native', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn(), success: jest.fn() }) }))
const mockParams: { user_code?: string } = {}
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true, replace: jest.fn() },
  useLocalSearchParams: () => mockParams,
}))

const json = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }))
const fetchMock = jest.fn()
globalThis.fetch = fetchMock

beforeEach(() => {
  fetchMock.mockReset()
  delete mockParams.user_code
  useAuth.setState({ token: 'tok', email: 'hop@example.com', serverUrl: 'http://api.test' })
})

const renderScreen = () =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <ConnectWatchScreen />
    </SafeAreaProvider>,
  )

test('claims and approves the typed code, then shows the happy bunny', async () => {
  fetchMock.mockImplementationOnce(() => json(200, { user_code: 'XQ6HLV8W', status: 'pending' })).mockImplementationOnce(() => json(200, { success: true }))
  await renderScreen()
  await fireEvent.changeText(screen.getByLabelText('Code from the watch'), 'xq6h-lv8w')
  expect(screen.getByDisplayValue('XQ6H-LV8W')).toBeOnTheScreen()
  expect(screen.queryByText(/Only approve a code/)).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Connect watch' }))

  expect(await screen.findByText('Connected!')).toBeOnTheScreen()
  expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/auth/device?user_code=XQ6HLV8W')
  expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer tok')
  expect(fetchMock.mock.calls[1][0]).toBe('http://api.test/api/auth/device/approve')
  expect(fetchMock.mock.calls[1][1].method).toBe('POST')
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ userCode: 'XQ6HLV8W' })
})

test('the deep link fills in the code; a wrong code shows an inline error', async () => {
  mockParams.user_code = 'AAAABBBB'
  fetchMock.mockImplementationOnce(() => json(400, { error: 'invalid_request', error_description: 'Invalid user code' }))
  await renderScreen()
  expect(screen.getByDisplayValue('AAAA-BBBB')).toBeOnTheScreen()
  // A linked code is never approved on its own: a warning, and nothing is sent until the tap.
  expect(screen.getByText(/Only approve a code that is shown on your own watch right now/)).toBeOnTheScreen()
  await new Promise((r) => setTimeout(r, 50))
  expect(fetchMock).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByRole('button', { name: 'Connect watch' }))
  expect(await screen.findByText("This code doesn't match. Check it on the watch.")).toBeOnTheScreen()
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

test('signed out: asks to sign in first', async () => {
  useAuth.setState({ token: null })
  await renderScreen()
  expect(screen.getByText('Sign in first')).toBeOnTheScreen()
  expect(screen.queryByLabelText('Code from the watch')).toBeNull()
})
