import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { dayKey, type FriendsResponse, type FriendStatus } from '@shared/index.ts'
import { useAuth } from '@/lib/auth'
import { toast } from '@/lib/toast'
import { useApp } from '@/store'
import { useFriends } from '../data'
import { FriendsScreen } from '../friends-screen'
import { FriendsToday } from '../friends-today'

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('expo-notifications', () => ({}))
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() }, useIsFocused: () => true }))
jest.mock('@/lib/toast', () => ({ toast: Object.assign(jest.fn(), { dismiss: jest.fn(), error: jest.fn() }) }))
jest.mock('@/features/reminders', () => ({
  useNotificationPermission: () => 'granted',
  openSystemSettings: jest.fn(),
  readPermission: jest.fn(async () => undefined),
  setupNotifications: jest.fn(async () => undefined),
}))

const json = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
const fetchMock = jest.fn()
globalThis.fetch = fetchMock
const sent = (path: string) => fetchMock.mock.calls.find(([url]) => String(url).endsWith(path))

const today = dayKey(new Date(), '04:00')
const status = (patch: Partial<FriendStatus>): FriendStatus => ({
  dayKey: today,
  todayMl: 0,
  goalMl: 2000,
  weekKey: '2000-01-03',
  weekWalked: 0,
  streakDays: 3,
  coins: 50,
  updatedAt: new Date().toISOString(),
  ...patch,
})
const profile = (id: string, name: string) => ({ id, name, bunnyName: `${name}s Hase`, fur: null, outfit: null, buddy: null })
const data: FriendsResponse = {
  me: 'me',
  friends: [
    { ...profile('u2', 'Mia'), status: status({ todayMl: 1500 }), balance: 120 },
    { ...profile('u3', 'Ole'), status: null, balance: 0 },
  ],
  incoming: [{ ...profile('u4', 'Lu'), createdAt: '2026-12-07T08:00:00.000Z' }],
  outgoing: [],
  gifts: [{ id: 'g1', fromId: 'u2', toId: 'me', amount: 30, createdAt: '2026-12-06T08:00:00.000Z' }],
}

const initial = useApp.getState()
beforeEach(() => {
  jest.clearAllMocks()
  fetchMock.mockImplementation((url: string) => json(200, url.endsWith('/api/friends') ? data : {}))
  useApp.setState({ ...initial, entries: [], gifts: { received: 100, sent: 0 }, settings: { ...initial.settings, goalMl: 2000, units: 'ml' } })
  useAuth.setState({ token: 'tok', email: 'hop@example.com', serverUrl: 'http://api.test' })
  useFriends.setState({ data, failed: false })
})

const renderScreen = () =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <FriendsScreen />
    </SafeAreaProvider>,
  )

test('signed out: a friendly explainer that leads to the account', async () => {
  useAuth.setState({ token: null })
  await renderScreen()
  expect(screen.getByText('Sipping is sweeter together')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Go to account' }))
  expect(router.push).toHaveBeenCalledWith('/account')
})

test('signed in: requests, the ranked comparison, friend cards and gifts', async () => {
  await renderScreen()
  expect(screen.getByText('would like to be friends', { exact: false })).toBeOnTheScreen()
  // Mia drank 75 % of her goal, the user nothing yet, Ole has not synced.
  expect(screen.getByLabelText('1. Mia: 1.5 l / 2 l')).toBeOnTheScreen()
  expect(screen.getByLabelText('2. You: 0 ml / 2 l')).toBeOnTheScreen()
  expect(screen.getByLabelText('3. Ole: Not synced yet')).toBeOnTheScreen()
  expect(screen.getByLabelText('Mia with Mias Hase, 120 coins, streak 3 days')).toBeOnTheScreen()
  expect(screen.getByText('Mia gave you 30 coins')).toBeOnTheScreen()

  // Mia's week is an old one: it counts as nothing.
  await fireEvent.press(screen.getByRole('radio', { name: 'Week' }))
  expect(screen.getByLabelText('1. You: 0 of 6 daily goals')).toBeOnTheScreen()

  await fireEvent.press(screen.getByRole('button', { name: 'Accept' }))
  await waitFor(() => expect(sent('/api/friends/requests/u4/accept')).toBeTruthy())
  expect(toast).toHaveBeenCalledWith('You and Lu are friends now!')
})

test('the friend sheet sends coins after a confirmation, limited by the own balance', async () => {
  fetchMock.mockImplementation((url: string) => json(200, url.endsWith('/gift') ? { gifts: { received: 100, sent: 25 } } : data))
  await renderScreen()
  await fireEvent.press(screen.getByLabelText(/^Mia with/))
  // 100 coins: the 100 chip fits, a custom 150 does not.
  await fireEvent.changeText(screen.getByLabelText('Custom amount'), '150')
  expect(screen.getByText('Between 1 and 100 coins')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('radio', { name: '25' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Send 25 coins' }))
  expect(screen.getByText('Send 25 coins to Mia?')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Yes, send' }))

  await waitFor(() => expect(useApp.getState().gifts).toEqual({ received: 100, sent: 25 }))
  expect(JSON.parse(sent('/api/friends/u2/gift')![1].body)).toEqual({ amount: 25 })
})

test('a nudge too soon gets a kind answer', async () => {
  fetchMock.mockImplementation((url: string) => (url.endsWith('/nudge') ? json(429, { error: 'Too many requests' }) : json(200, data)))
  await renderScreen()
  await fireEvent.press(screen.getByLabelText(/^Mia with/))
  await fireEvent.press(screen.getByRole('button', { name: 'Nudge' }))
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Mia was nudged just now. Try again in an hour.'))
})

test('search: nobody found, or a user to send a request to', async () => {
  fetchMock.mockImplementation((url: string, init: RequestInit) => {
    if (url.endsWith('/search')) {
      const { email } = JSON.parse(String(init.body))
      return json(200, email === 'mia@example.com' ? { user: profile('u5', 'Mina'), relation: 'none' } : { user: null, relation: 'none' })
    }
    if (url.endsWith('/requests')) return json(200, { relation: 'outgoing' })
    return json(200, data)
  })
  await renderScreen()
  await fireEvent.changeText(screen.getByLabelText('Email address'), 'nobody@example.com')
  await fireEvent.press(screen.getByRole('button', { name: 'Search' }))
  expect(await screen.findByText('Nobody with this address yet. Is it spelled right?')).toBeOnTheScreen()

  await fireEvent.changeText(screen.getByLabelText('Email address'), ' Mia@Example.com ')
  await fireEvent.press(screen.getByRole('button', { name: 'Search' }))
  await fireEvent.press(await screen.findByRole('button', { name: 'Send request' }))
  expect(await screen.findByRole('button', { name: 'Request sent' })).toBeOnTheScreen()
  expect(JSON.parse(sent('/api/friends/requests')![1].body)).toEqual({ userId: 'u5' })
})

test('Today: a compact row with each friend’s share of today, nothing without friends or signed out', async () => {
  const view = await render(<FriendsToday todayKey={today} />)
  await fireEvent.press(screen.getByLabelText('Mia: 75 percent of the daily goal'))
  expect(router.navigate).toHaveBeenCalledWith('/friends')
  expect(screen.getByLabelText('Ole: 0 percent of the daily goal')).toBeOnTheScreen()

  useFriends.setState({ data: { ...data, friends: [] } })
  await view.rerender(<FriendsToday todayKey={today} />)
  expect(screen.queryByText('Friends today')).toBeNull()
})
