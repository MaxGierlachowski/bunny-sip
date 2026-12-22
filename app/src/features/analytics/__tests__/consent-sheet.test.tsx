import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useAnalytics } from '@/lib/analytics'
import { ConsentSheet } from '../consent-sheet'

jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined } }))
jest.mock('expo-router', () => ({ router: {} }))
jest.mock('@/lib/analytics', () => ({ ...jest.requireActual('@/lib/analytics'), analyticsAvailable: true }))

beforeEach(() => act(() => useAnalytics.setState({ consent: null, id: null, queue: [] })))

test.each([
  ['Yes, sure', true],
  ['No, thanks', false],
])('"%s" answers once and the question goes away', async (label, consent) => {
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <ConsentSheet />
    </SafeAreaProvider>,
  )
  await fireEvent.press(screen.getByText(label))
  await waitFor(() => expect(useAnalytics.getState().consent).toBe(consent))
  expect(screen.queryByText(label)).toBeNull()
})
