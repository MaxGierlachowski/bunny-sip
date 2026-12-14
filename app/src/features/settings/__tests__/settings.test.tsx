import { fireEvent, render, screen } from '@testing-library/react-native'
import { Text, useColorScheme } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Uniwind } from 'uniwind'
import { useApp } from '@/store'
import { useColorThemeVariables, useThemeColors } from '@/theme/colors'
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

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: jest.fn(() => 'light') }))

const initial = useApp.getState()

beforeEach(() => useApp.setState({ ...initial, settings: { ...initial.settings, goalMl: 2000, units: 'ml' } }))

/** Applies the colour theme like RootLayout and shows the current primary colour. */
function ThemeProbe() {
  useColorThemeVariables()
  return <Text testID="primary">{useThemeColors().primary}</Text>
}

const renderSettings = () =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <SettingsScreen />
      <ThemeProbe />
    </SafeAreaProvider>,
  )
// Only the date is fixed, for the Christmas season.
const onDate = (iso: string) => jest.useFakeTimers({ now: new Date(iso), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame'] })
afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
  jest.mocked(useColorScheme).mockReturnValue('light')
})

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

test('picking a colour theme stores it and swaps the CSS variables and colours', async () => {
  const update = jest.spyOn(Uniwind, 'updateCSSVariables')
  await renderSettings()
  expect(screen.getByRole('radio', { name: 'Strawberry' })).toBeChecked()
  expect(screen.getByTestId('primary')).toHaveTextContent('#FF8FB1')

  await fireEvent.press(screen.getByRole('radio', { name: 'Lavender' }))
  expect(useApp.getState().settings.colorTheme).toBe('lavendel')
  expect(screen.getByRole('radio', { name: 'Lavender' })).toBeChecked()
  expect(update).toHaveBeenCalledWith('light', expect.objectContaining({ '--color-primary': '#B9A3F5', '--color-background': '#F8F5FF' }))
  expect(update).toHaveBeenCalledWith('dark', expect.objectContaining({ '--color-primary': '#C3B0FF', '--color-background': '#16141F' }))
  expect(screen.getByTestId('primary')).toHaveTextContent('#B9A3F5')
})

test('dark mode still follows the system in every theme', async () => {
  jest.mocked(useColorScheme).mockReturnValue('dark')
  useApp.getState().updateSettings({ colorTheme: 'pfirsich' })
  await renderSettings()
  expect(screen.getByTestId('primary')).toHaveTextContent('#FFBF9B')
})

test('the Christmas look switch shows in season and turns the look off', async () => {
  onDate('2026-12-14T12:00:00')
  await renderSettings()
  await fireEvent.press(screen.getByRole('switch', { name: /Christmas look/ }))
  expect(useApp.getState().settings.christmasLook).toBe(false)
})

test('there is no Christmas look switch out of season', async () => {
  onDate('2027-02-01T12:00:00')
  await renderSettings()
  expect(screen.queryByRole('switch', { name: /Christmas look/ })).toBeNull()
})
