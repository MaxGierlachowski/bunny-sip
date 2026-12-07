import { fireEvent, render, screen } from '@testing-library/react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useApp } from '@/store'
import { SettingsScreen } from '../SettingsScreen'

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
// sonner-native pulls in gesture-handler, which needs the UI runtime; toasts are not under test here.
jest.mock('sonner-native', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn(), success: jest.fn(), loading: jest.fn(), dismiss: jest.fn() }) }))
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true, replace: jest.fn() }, useIsFocused: () => true }))

const initial = useApp.getState()

beforeEach(() => useApp.setState({ ...initial, settings: { ...initial.settings, goalMl: 2000, units: 'ml' } }))

const renderSettings = () =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <SettingsScreen />
    </SafeAreaProvider>,
  )

test('switches units between ml and oz', async () => {
  await renderSettings()
  expect(screen.getByText('2,000 ml')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('radio', { name: 'Ounces (oz)' }))
  expect(useApp.getState().settings.units).toBe('oz')
  expect(screen.getByText('68 oz')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('radio', { name: 'Millilitres (ml)' }))
  expect(useApp.getState().settings.units).toBe('ml')
})

test('steps the daily goal and takes over the recommendation', async () => {
  useApp.getState().updateSettings({ weightKg: 80, activity: 'medium' })
  await renderSettings()
  await fireEvent.press(screen.getByRole('button', { name: 'Increase goal' }))
  expect(useApp.getState().settings.goalMl).toBe(2050)
  await fireEvent.press(screen.getByRole('button', { name: 'Decrease goal' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Decrease goal' }))
  expect(useApp.getState().settings.goalMl).toBe(1950)

  // 80 kg * 33 ml + 350 ml for medium activity, rounded to 50.
  await fireEvent.press(screen.getByRole('button', { name: 'Use it' }))
  expect(useApp.getState().settings.goalMl).toBe(3000)
  expect(screen.getByText('3,000 ml')).toBeOnTheScreen()
})

test('reorders favourite cups', async () => {
  await renderSettings()
  const [first, second] = useApp.getState().settings.cups
  await fireEvent.press(screen.getByRole('button', { name: `Move ${second.name} up` }))
  expect(useApp.getState().settings.cups.slice(0, 2).map((c) => c.id)).toEqual([second.id, first.id])
})
