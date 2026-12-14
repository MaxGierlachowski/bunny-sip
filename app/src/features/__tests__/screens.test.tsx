import { fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { activeEntries, newEntry, type DrinkEntry } from '@shared/index.ts'
import { BurrowScreen } from '@/features/burrow/burrow-screen'
import { HistoryScreen } from '@/features/history/history-screen'
import { OnboardingScreen } from '@/features/onboarding/onboarding-screen'
import { DrinkForm } from '@/features/today/drink-form'
import { TodayScreen } from '@/features/today/today-screen'
import { undoToast } from '@/lib/toast'
import { useApp } from '@/store'

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: () => true },
  useIsFocused: () => true,
}))
// Toasts are checked through their calls; the undo callback is invoked by the test.
jest.mock('@/lib/toast', () => ({
  toast: Object.assign(jest.fn(), { dismiss: jest.fn() }),
  undoToast: jest.fn(() => 'undo-id'),
}))
// Gesture handler needs a native worklet runtime that Jest (web Reanimated) has not: plain views instead.
jest.mock('react-native-gesture-handler', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  const passthrough = ({ children }: { children: ReactNode }) => children
  return {
    GestureHandlerRootView: View,
    GestureDetector: passthrough,
    Directions: { LEFT: 2, RIGHT: 1 },
    useFlingGesture: () => ({}),
    useSimultaneousGestures: () => ({}),
    Gesture: new Proxy({}, { get: () => () => new Proxy({}, { get: (_, __, self) => () => self }) }),
  }
})
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => ({ __esModule: true, default: ({ children }: { children: ReactNode }) => children }))
jest.mock('@/features/reminders', () => ({ requestReminders: jest.fn(async () => true) }))

const initial = useApp.getState()
beforeEach(() => {
  jest.clearAllMocks()
  useApp.setState({ ...initial, entries: [], onboarded: true, celebratedDay: null, seenAchievements: [], settings: { ...initial.settings, goalMl: 2000, units: 'ml' } })
})

const withInsets = (ui: ReactNode) =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      {ui}
    </SafeAreaProvider>,
  )

const active = () => activeEntries(useApp.getState().entries)

test('quick add logs a drink, shows the new total and undo removes it', async () => {
  await withInsets(<TodayScreen />)
  expect(screen.getByTestId('today-total')).toHaveTextContent('0')

  await fireEvent.press(screen.getByRole('button', { name: 'Add 250 ml water' }))
  expect(active()).toHaveLength(1)
  expect(screen.getByTestId('today-total')).toHaveTextContent('250')
  expect(screen.getByText('1,750 ml to go', { exact: false })).toBeOnTheScreen()

  const [message, undo] = jest.mocked(undoToast).mock.calls[0]
  expect(message).toBe('Added 250 ml water')
  await undo()
  expect(active()).toHaveLength(0)
  // Undo is a tombstone, so the deletion syncs.
  expect(useApp.getState().entries[0].deletedAt).toBeTruthy()
  expect(await screen.findByText('No sips yet today')).toBeOnTheScreen()
})

test('drink sheet saves the chosen drink and amount', async () => {
  await withInsets(<DrinkForm />)
  await fireEvent.press(screen.getByRole('radio', { name: 'Milk' }))
  expect(screen.getByText('Milk counts 120 %.')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('radio', { name: 'Bottle 500 ml' }))
  await fireEvent.press(screen.getByRole('button', { name: 'More' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Add 550 ml milk' }))

  expect(active()).toEqual([expect.objectContaining({ drink: 'milk', amountMl: 550 })])
})

test('onboarding saves name and goal, then completes', async () => {
  useApp.setState({ onboarded: false })
  await withInsets(<OnboardingScreen />)
  await fireEvent.changeText(screen.getByLabelText('What should I be called?'), 'Mümmel')
  await fireEvent.press(screen.getByRole('button', { name: 'Let’s go' }))

  await fireEvent.press(screen.getByRole('radio', { name: 'Very active' }))
  // 2000 ml + 700 ml for very active, then one step up.
  expect(screen.getByText('2,700 ml')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'More' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Not now' }))

  // Step 5 "Your plan": the result, then the Plus paywall once; "Not now" there finishes.
  expect(screen.getByText('Your plan is ready')).toBeOnTheScreen()
  expect(screen.getByText('2.8 litres')).toBeOnTheScreen()
  expect(useApp.getState().onboarded).toBe(false)
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }))
  expect(screen.getByText('Mümmel has more to show')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Not now' }))

  const s = useApp.getState()
  expect(s.onboarded).toBe(true)
  expect(s.settings).toMatchObject({ bunnyName: 'Mümmel', goalMl: 2750, activity: 'high' })
})

test('burrow selects an unlocked outfit and keeps locked ones locked', async () => {
  useApp.setState({ entries: [newEntry({ drink: 'water', amountMl: 250 }, new Date())] })
  await withInsets(<BurrowScreen />)
  await fireEvent.press(screen.getByRole('radio', { name: 'Scarf' }))
  expect(useApp.getState().settings.outfit).toBe('scarf')

  await fireEvent.press(screen.getByRole('radio', { name: /^Crown, locked/ }))
  expect(useApp.getState().settings.outfit).toBe('scarf')
})

test('history shows streak, average, goal rate and favourite drink', async () => {
  const now = new Date()
  const entries: DrinkEntry[] = [0, 1, 2].flatMap((daysAgo) => {
    const at = new Date(now.getTime() - daysAgo * 86_400_000)
    at.setHours(12, 0, 0, 0)
    return [newEntry({ drink: 'tea', amountMl: 1000, loggedAt: at }, at), newEntry({ drink: 'tea', amountMl: 1000, loggedAt: at }, at)]
  })
  useApp.setState({ entries })
  await withInsets(<HistoryScreen />)

  expect(screen.getByLabelText(/Current streak 3 days, best 3 days/)).toBeOnTheScreen()
  expect(screen.getByLabelText('Avg a day: 2 l')).toBeOnTheScreen()
  expect(screen.getByLabelText('Goal rate: 100 %')).toBeOnTheScreen()
  expect(screen.getByLabelText('Favourite: Tea')).toBeOnTheScreen()
})

test('history has a friendly empty state', async () => {
  await withInsets(<HistoryScreen />)
  expect(screen.getByText('Your history starts with your first sip')).toBeOnTheScreen()
})
