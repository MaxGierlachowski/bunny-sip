import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { addDays, challengesFor, dayKey, newEntry, rewards, weekday, type DrinkEntry, type DrinkId, type StoreState } from '@shared/index.ts'
import { BurrowScreen } from '@/features/burrow/burrow-screen'
import { claimChallenge } from '@/features/challenges/challenges'
import { ChallengesScreen } from '@/features/challenges/challenges-screen'
import { usePlusStore } from '@/features/plus/state'
import { TodayScreen } from '@/features/today/today-screen'
import { useApp } from '@/store'

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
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
const store = (patch: Partial<StoreState> = {}): StoreState => ({ plus: { active: false, until: null, plan: null, trial: false }, coins: 0, boxesBought: 0, opened: [], items: [], ...patch })
const plusStatus = (active: boolean) => ({ device: { active, until: null, plan: active ? ('yearly' as const) : null, trial: false } })
const setPlus = (active: boolean) => act(() => usePlusStore.setState(plusStatus(active)))

beforeEach(() => {
  jest.clearAllMocks()
  usePlusStore.setState(plusStatus(false))
  useApp.setState({ ...initial, entries: [], onboarded: true, store: null, settings: { ...initial.settings, goalMl: 2000, units: 'ml', bunnyName: 'Hops', outfit: null, buddy: null, bonus: {}, challenges: [], wardrobe: [] } })
})

const withInsets = (ui: ReactNode) =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      {ui}
    </SafeAreaProvider>,
  )

const todayKey = () => dayKey(new Date(), useApp.getState().settings.dayStart)
const at = (key: string, hour: number) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, hour)
}
const drink = (key: string, hour: number, drinkId: DrinkId = 'water', amountMl = 2000): DrinkEntry => newEntry({ drink: drinkId, amountMl, loggedAt: at(key, hour) }, at(key, hour))
const plusOpened = (placement: string, item?: string) => expect(router.push).toHaveBeenCalledWith({ pathname: '/plus', params: item ? { placement, item } : { placement } })
type Node = { props?: { source?: unknown }; children?: (Node | string)[] | null }
/** Whether a painted image from `path` is drawn on the screen. */
const hasArt = (path: string) => {
  const visit = (node: Node | string | null): boolean => typeof node === 'object' && !!node && (JSON.stringify(node.props?.source ?? '').includes(path) || (node.children ?? []).some(visit))
  const json = screen.toJSON() as Node | Node[] | null
  return (Array.isArray(json) ? json : [json]).some(visit)
}
/** Lays out the Today hero, so the bunny is drawn. */
const layoutHero = () => fireEvent(screen.getByLabelText(/Glass:/).parent!, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 353, height: 320 } } })

test('free users see legendary outfits locked and a tap opens the Plus sheet with that item', async () => {
  useApp.setState({ store: store({ coins: 5000 }) })
  await withInsets(<BurrowScreen />)
  await fireEvent.press(screen.getByRole('radio', { name: 'Star crown, Plus only' }))
  plusOpened('legendary', 'star-crown')
  expect(useApp.getState().settings.wardrobe).toEqual([])
})

test('Plus users buy a legendary outfit with coins', async () => {
  await setPlus(true)
  useApp.setState({ store: store({ coins: 700 }) })
  await withInsets(<BurrowScreen />)
  await fireEvent.press(screen.getByRole('radio', { name: 'Star crown, legendary, 600 coins' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Buy for 600 coins' }))
  await waitFor(() => expect(useApp.getState().settings.wardrobe).toEqual(['star-crown']))
  expect(useApp.getState().settings.outfit).toBe('star-crown')
})

test('buddies are locked for free users, and a Plus buddy replaces the bunny on Today', async () => {
  await withInsets(<BurrowScreen />)
  await fireEvent.press(screen.getByRole('radio', { name: 'Cat, Plus only' }))
  plusOpened('buddy', 'cat')
  expect(useApp.getState().settings.buddy).toBeNull()

  await setPlus(true)
  await withInsets(<BurrowScreen />)
  await fireEvent.press(screen.getByRole('radio', { name: 'Cat' }))
  expect(useApp.getState().settings.buddy).toBe('cat')

  await withInsets(<TodayScreen />)
  await layoutHero()
  expect(hasArt('buddies/cat.webp')).toBe(true)
  // When Plus ends the bunny comes back.
  await setPlus(false)
  await withInsets(<TodayScreen />)
  await layoutHero()
  expect(hasArt('buddies/cat.webp')).toBe(false)
  expect(hasArt('art/bunny/snow-')).toBe(true)
})

test('tapping the bunny opens the emote picker for Plus, free users get the Plus sheet', async () => {
  await withInsets(<TodayScreen />)
  await fireEvent.press(screen.getByRole('button', { name: 'Tap Hops' }))
  expect(screen.queryByRole('menu')).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Emotes with Plus' }))
  plusOpened('emote')

  await setPlus(true)
  await withInsets(<TodayScreen />)
  await fireEvent.press(screen.getByRole('button', { name: 'Tap Hops: emotes' }))
  await fireEvent.press(screen.getByRole('menuitem', { name: 'Wink' }))
  expect(screen.getByText('Hops winks at you.')).toBeOnTheScreen()
})

/** Seven daily goals in this week: the whole path plus the bonus section. */
const fullWeek = () => {
  const monday = addDays(todayKey(), -weekday(todayKey()))
  return { weekKey: monday, entries: Array.from({ length: 7 }, (_, i) => drink(addDays(monday, i), 12)) }
}

test('the bonus path is locked for free users and nothing is recorded', async () => {
  const { entries } = fullWeek()
  useApp.setState({ entries })
  await withInsets(<TodayScreen />)
  expect(screen.queryByText('Your bonus trail is waiting')).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Unlock the bonus trail with Plus' }))
  plusOpened('bonus')
  expect(useApp.getState().settings.bonus).toEqual({})
})

test('the bonus gate card asks on the other days of the week', async () => {
  useApp.setState({ entries: fullWeek().entries.slice(0, 3) })
  await withInsets(<TodayScreen />)
  expect(screen.getByText('Your bonus trail is waiting')).toBeOnTheScreen()
})

test('walking the bonus path with Plus records it and the box station opens the box', async () => {
  await setPlus(true)
  const { entries, weekKey } = fullWeek()
  useApp.setState({ entries })
  await withInsets(<TodayScreen />)
  expect(useApp.getState().settings.bonus).toEqual({ [weekKey]: 1 })
  expect(screen.getByText('Your 7th daily goal · 5 of 5 stations')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Mystery Box, Bonus goal done · open it now' }))
  expect(router.push).toHaveBeenCalledWith({ pathname: '/box', params: { source: `bonus:${weekKey}` } })
})

/** Every challenge kind done this month: water before 9 on 20 days, tea on 5 days, 7 different drinks. */
const allChallengesDone = (): DrinkEntry[] => {
  const first = `${todayKey().slice(0, 7)}-01`
  const days = Array.from({ length: 20 }, (_, i) => addDays(first, i))
  const drinks: DrinkId[] = ['tea', 'coffee', 'milk', 'juice', 'soda', 'smoothie', 'sparkling']
  const teas = days.slice(0, 5).map((key) => drink(key, 16, 'tea', 200))
  return [...days.map((key) => drink(key, 8)), ...drinks.map((id, i) => drink(days[i], 14, id, 200)), ...teas]
}

test('challenges show progress, a claim adds the key once and coins show in the balance', async () => {
  await setPlus(true)
  useApp.setState({ entries: allChallengesDone() })
  await withInsets(<ChallengesScreen />)
  const buttons = screen.getAllByRole('button', { name: 'Claim reward' })
  expect(buttons).toHaveLength(3)

  const month = todayKey().slice(0, 7)
  const index = challengesFor(month).findIndex((c) => c.reward.kind === 'coins')
  const key = `${month}:${challengesFor(month)[index].id}`
  const before = rewards(useApp.getState().entries, useApp.getState().settings).balance
  await fireEvent.press(buttons[index])
  await fireEvent.press(buttons[index])
  expect(useApp.getState().settings.challenges).toEqual([key])
  expect(screen.getAllByRole('button', { name: 'Claim reward' })).toHaveLength(2)
  const balance = before + 100
  expect(rewards(useApp.getState().entries, useApp.getState().settings).balance).toBe(balance)
  await withInsets(<BurrowScreen />)
  expect(screen.getByLabelText(`${balance} coins`)).toBeOnTheScreen()
})

test('claiming a box challenge opens the box', async () => {
  await setPlus(true)
  useApp.setState({ entries: allChallengesDone() })
  await withInsets(<ChallengesScreen />)
  const month = todayKey().slice(0, 7)
  const index = challengesFor(month).findIndex((c) => c.reward.kind === 'box')
  await fireEvent.press(screen.getAllByRole('button', { name: 'Claim reward' })[index])
  expect(router.push).toHaveBeenCalledWith({ pathname: '/box', params: { source: `challenge:${month}:${challengesFor(month)[index].id}` } })
})

test('a challenge is only claimed when it is done and Plus is active', async () => {
  const key = `${todayKey().slice(0, 7)}:${challengesFor(todayKey().slice(0, 7))[0].id}`
  await setPlus(true)
  claimChallenge(key)
  expect(useApp.getState().settings.challenges).toEqual([])
  await setPlus(false)
  useApp.setState({ entries: allChallengesDone() })
  claimChallenge(key)
  expect(useApp.getState().settings.challenges).toEqual([])
})

test('free users see the challenges without counters and join through Plus', async () => {
  useApp.setState({ entries: allChallengesDone() })
  await withInsets(<ChallengesScreen />)
  expect(screen.queryByRole('button', { name: 'Claim reward' })).toBeNull()
  expect(screen.queryByText(/\d+ \/ \d+/)).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Join with Plus' }))
  plusOpened('challenges')
})
