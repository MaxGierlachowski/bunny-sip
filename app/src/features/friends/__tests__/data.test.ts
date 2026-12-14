import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import type { FriendsResponse } from '@shared/index.ts'
import { signOut, useAuth } from '@/lib/auth'
import { useApp } from '@/store'
import { refreshFriends, sendGift, startFriends, useFriends } from '../data'
import { startPush } from '../push'

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('expo-router', () => ({ router: { navigate: jest.fn() }, useIsFocused: () => true }))
jest.mock('@/features/reminders', () => ({ setupNotifications: jest.fn(async () => undefined), readPermission: jest.fn(async () => undefined) }))

const mockListeners: Record<string, ((value: unknown) => void)[]> = { response: [], received: [], token: [] }
const listen = (kind: string) =>
  jest.fn((fn: (value: unknown) => void) => {
    mockListeners[kind].push(fn)
    return { remove: () => mockListeners[kind].splice(mockListeners[kind].indexOf(fn), 1) }
  })
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
  getDevicePushTokenAsync: jest.fn(async () => ({ type: 'ios', data: 'device-1' })),
  addPushTokenListener: listen('token'),
  addNotificationReceivedListener: listen('received'),
  addNotificationResponseReceivedListener: listen('response'),
  getLastNotificationResponseAsync: jest.fn(async () => null),
  clearLastNotificationResponseAsync: jest.fn(async () => undefined),
}))

const json = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
const fetchMock = jest.fn()
globalThis.fetch = fetchMock
const calls = () => fetchMock.mock.calls.map(([url, init]) => `${init.method} ${String(url).replace('http://api.test', '')}`)
const body = (i: number) => JSON.parse(fetchMock.mock.calls[i][1].body)
const tick = () => new Promise((r) => setTimeout(r, 0))

const friends: FriendsResponse = {
  me: 'u1',
  friends: [{ id: 'u2', name: 'Mia', bunnyName: 'Kiki', fur: 'cocoa', outfit: null, buddy: null, status: null, balance: 40 }],
  incoming: [],
  outgoing: [],
  gifts: [],
}

const initial = useApp.getState()
let clock = Date.parse('2026-12-07T10:00:00Z')
beforeEach(async () => {
  fetchMock.mockReset()
  fetchMock.mockImplementation((url: string) => json(200, url.endsWith('/gift') ? { gifts: { received: 0, sent: 25 } } : friends))
  useApp.setState({ ...initial })
  useAuth.setState({ token: 'tok', email: 'hop@example.com', serverUrl: 'http://api.test' })
  // Every test starts past the 30 s freshness window of the previous test's load.
  clock += 60_000
  jest.spyOn(Date, 'now').mockImplementation(() => clock)
  useFriends.setState({ data: null, failed: false })
})
afterEach(() => jest.restoreAllMocks())

test('loads once for parallel callers and skips a fresh list unless forced', async () => {
  await Promise.all([refreshFriends(), refreshFriends()])
  expect(calls()).toEqual(['GET /api/friends'])
  expect(useFriends.getState().data).toEqual(friends)
  await refreshFriends()
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await refreshFriends(true)
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

test('a gift stores the totals the server answers and reloads the friends', async () => {
  await sendGift('u2', 25)
  expect(calls()).toEqual(['POST /api/friends/u2/gift', 'GET /api/friends'])
  expect(body(0)).toEqual({ amount: 25 })
  expect(useApp.getState().gifts).toEqual({ received: 0, sent: 25 })
})

test('signed out: no requests and the list is dropped', async () => {
  const stop = startFriends()
  await tick()
  expect(useFriends.getState().data).toEqual(friends)
  useAuth.setState({ token: null })
  await tick()
  expect(useFriends.getState().data).toBeNull()
  fetchMock.mockClear()
  await refreshFriends(true)
  expect(fetchMock).not.toHaveBeenCalled()
  stop()
})

test('a friend push refreshes the list; tapping it opens the Friends tab, other taps do not', async () => {
  const stop = startFriends()
  await tick()
  fetchMock.mockClear()
  mockListeners.received.forEach((fn) => fn({ request: { identifier: 'p1', content: { data: { kind: 'drink', friendId: 'u2' } }, trigger: { type: 'push' } } }))
  await tick()
  expect(calls()).toEqual(['GET /api/friends'])

  const tap = (identifier: string, data: object) =>
    mockListeners.response.forEach((fn) => fn({ actionIdentifier: 'expo.modules.notifications.actions.DEFAULT', notification: { date: 1, request: { identifier, content: {}, trigger: { type: 'push', remoteMessage: { data } } } } }))
  tap('reminder', { kind: 'reminder' })
  expect(router.navigate).not.toHaveBeenCalled()
  tap('p2', { kind: 'nudge', friendId: 'u2' })
  expect(router.navigate).toHaveBeenCalledWith('/friends')
  stop()
})

test('push token: registered with platform and language, again when it changes, dropped before sign out', async () => {
  const stop = startPush()
  await tick()
  expect(calls()).toEqual(['POST /api/push/token'])
  expect(body(0)).toEqual({ token: 'device-1', platform: 'ios', lang: 'en' })

  mockListeners.token.forEach((fn) => fn({ type: 'ios', data: 'device-2' }))
  await tick()
  expect(body(1)).toMatchObject({ token: 'device-2' })

  await signOut()
  expect(calls().slice(2)).toEqual(['DELETE /api/push/token', 'POST /api/auth/sign-out'])
  expect(body(2)).toEqual({ token: 'device-2' })
  expect(useAuth.getState().token).toBeNull()
  stop()
})

test('without Firebase config there is no token: nothing is sent and nothing breaks', async () => {
  jest.mocked(Notifications.getDevicePushTokenAsync).mockRejectedValueOnce(new Error('Default FirebaseApp is not initialized'))
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  const stop = startPush()
  await tick()
  expect(fetchMock).not.toHaveBeenCalled()
  expect(warn).toHaveBeenCalledTimes(1)
  stop()
})
