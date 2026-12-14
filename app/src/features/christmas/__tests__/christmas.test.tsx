import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { Text } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { useLoop } from '@/components/bunny/Bunny'
import { useClock } from '@/components/bunny/Companion'
import { BurrowScreen } from '@/features/burrow/burrow-screen'
import { TodayScreen } from '@/features/today/today-screen'
import { useApp } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { ChristmasScope, FairyLights, Snowfall } from '..'

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: () => true },
  useIsFocused: () => true,
}))
jest.mock('@/lib/toast', () => ({ toast: Object.assign(jest.fn(), { dismiss: jest.fn() }), undoToast: jest.fn() }))
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => ({ __esModule: true, default: ({ children }: { children: ReactNode }) => children }))
// The animation clocks are spied on, so the test can tell whether a loop was started.
const spy = (path: string, name: string) => {
  const actual = jest.requireActual(path)
  return { __esModule: true, ...actual, [name]: jest.fn(actual[name]) }
}
jest.mock('@/components/bunny/Bunny', () => spy('@/components/bunny/Bunny', 'useLoop'))
jest.mock('@/components/bunny/Companion', () => spy('@/components/bunny/Companion', 'useClock'))
jest.mock('react-native-reanimated', () => ({ __esModule: true, ...jest.requireActual('react-native-reanimated'), useReducedMotion: jest.fn(() => false) }))

const initial = useApp.getState()
const withInsets = (ui: ReactNode) =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>{ui}</SafeAreaProvider>,
  )
// Only the date is fixed; timers stay real so the animation clocks behave as in the app.
const TIMERS = ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'nextTick', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime', 'performance'] as const
const at = (iso: string) => jest.useFakeTimers({ now: new Date(iso), doNotFake: [...TIMERS] })

beforeEach(() => {
  jest.clearAllMocks()
  useApp.setState({ ...initial, entries: [], onboarded: true, settings: { ...initial.settings, goalMl: 2000, units: 'ml', colorTheme: 'lavendel', christmasLook: undefined } })
})
afterEach(() => jest.useRealTimers())

const Probe = () => <Text testID="primary">{useThemeColors().primary}</Text>
const renderToday = () =>
  withInsets(
    <ChristmasScope>
      <TodayScreen />
      <Probe />
    </ChristmasScope>,
  )

test('in season Heute shows the advent countdown and the Christmas palette', async () => {
  at('2026-12-14T15:00:00')
  await renderToday()
  expect(screen.getByText('Happy Advent!')).toBeOnTheScreen()
  expect(screen.getByText('10 more days until Christmas Eve')).toBeOnTheScreen()
  expect(screen.getByTestId('primary')).toHaveTextContent('#D23C4B')
})

test('after the season Heute keeps the normal look and the user theme', async () => {
  at('2027-02-01T15:00:00')
  await renderToday()
  expect(screen.queryByText(/until Christmas Eve/)).toBeNull()
  expect(screen.getByText('Hello!')).toBeOnTheScreen()
  expect(screen.getByTestId('primary')).toHaveTextContent('#B9A3F5')
})

test('with the switch off Heute keeps the normal look in season', async () => {
  at('2026-12-14T15:00:00')
  useApp.getState().updateSettings({ christmasLook: false })
  await renderToday()
  expect(screen.queryByText(/until Christmas Eve/)).toBeNull()
  expect(screen.getByTestId('primary')).toHaveTextContent('#B9A3F5')
})

test('Hasenbau has the Christmas collection in season, out of the wardrobe', async () => {
  at('2026-12-14T15:00:00')
  await withInsets(<BurrowScreen />)
  expect(screen.getByText('Christmas collection')).toBeOnTheScreen()
  expect(screen.getAllByText('Santa hat')).toHaveLength(1)
})

test('Hasenbau has no Christmas collection after the season', async () => {
  at('2027-02-01T15:00:00')
  await withInsets(<BurrowScreen />)
  expect(screen.queryByText('Christmas collection')).toBeNull()
  expect(screen.queryByText('Santa hat')).toBeNull()
  expect(screen.queryByText('Christmas Eve')).toBeNull()
})

test('the Heiligabend scene sits in the collection and joins the scenes once owned', async () => {
  at('2026-12-14T15:00:00')
  await withInsets(<BurrowScreen />)
  expect(screen.getByLabelText('Christmas Eve, 350 coins')).toBeOnTheScreen()
  expect(screen.getAllByText('Christmas Eve')).toHaveLength(1)
  await act(() => useApp.getState().updateSettings({ wardrobe: ['christmas'] }))
  expect(screen.getAllByText('Christmas Eve')).toHaveLength(2)
})

test('an owned Christmas item stays in the scenes after the season', async () => {
  at('2027-02-01T15:00:00')
  useApp.getState().updateSettings({ wardrobe: ['christmas'] })
  await withInsets(<BurrowScreen />)
  expect(screen.getAllByText('Christmas Eve')).toHaveLength(1)
})

test('Reduce Motion starts no animation loop for snow and lights', async () => {
  jest.mocked(useReducedMotion).mockReturnValue(true)
  await withInsets(
    <>
      <FairyLights />
      <Snowfall density="screen" />
    </>,
  )
  // The flakes only mount once the snow knows its size.
  await act(() => fireEvent(screen.getByTestId('snowfall', { includeHiddenElements: true }), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 852 } } }))
  expect(jest.mocked(useClock).mock.calls.length).toBeGreaterThan(0)
  expect(jest.mocked(useLoop).mock.calls.length).toBeGreaterThan(0)
  expect(jest.mocked(useLoop).mock.calls.every(([enabled]) => !enabled)).toBe(true)
  expect(jest.mocked(useClock).mock.calls.every(([enabled]) => !enabled)).toBe(true)
})
