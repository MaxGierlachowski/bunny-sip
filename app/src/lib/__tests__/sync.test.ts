import { friendStatus } from '@shared/index.ts'
import { useApp } from '@/store'
import { useAuth } from '../auth'
import { buildSyncRequest, syncNow, useSyncStatus } from '../sync'

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))
jest.mock('expo-secure-store', () => {
  const data = new Map<string, string>()
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
})

const entry = (id: string, updatedAt: string) => ({
  id,
  drink: 'water' as const,
  amountMl: 250,
  loggedAt: updatedAt,
  updatedAt,
  deletedAt: null,
})

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } }))

const fetchMock = jest.fn()
globalThis.fetch = fetchMock
const sentBody = (call = 0) => JSON.parse(fetchMock.mock.calls[call][1].body)

const initial = useApp.getState()

beforeEach(() => {
  fetchMock.mockReset()
  useApp.setState({ ...initial, entries: [], sync: { cursor: 0, lastSyncedAt: null } })
  useAuth.setState({ token: 'tok', email: 'hop@example.com', serverUrl: 'http://api.test' })
})

describe('buildSyncRequest', () => {
  const settings = { ...initial.settings, updatedAt: '2026-12-07T08:00:00.000Z' }
  const entries = [entry('old', '2026-12-07T08:00:00.000Z'), entry('new', '2026-12-07T10:00:00.000Z')]

  test('first sync sends every entry with cursor 0, but no settings', () => {
    const req = buildSyncRequest({ entries, settings, sync: { cursor: 0, lastSyncedAt: null } })
    expect(req).toEqual({ cursor: 0, entries, settings: null, status: expect.any(Object) })
  })

  test('every request carries today’s numbers for friends', () => {
    const now = new Date('2026-12-07T12:00:00.000Z')
    const goal = { ...settings, goalMl: 1000, dayStart: '00:00' }
    const req = buildSyncRequest({ entries, settings: goal, sync: { cursor: 42, lastSyncedAt: '2026-12-07T11:00:00.000Z' } }, now)
    expect(req.entries).toEqual([])
    expect(req.status).toEqual(friendStatus(entries, goal, now))
    expect(req.status).toMatchObject({ goalMl: 1000, todayMl: 500, weekWalked: 0.5, updatedAt: now.toISOString() })
  })

  test('later syncs send only rows changed after lastSyncedAt and the cursor', () => {
    const req = buildSyncRequest({ entries, settings, sync: { cursor: 42, lastSyncedAt: '2026-12-07T09:00:00.000Z' } })
    expect(req.cursor).toBe(42)
    expect(req.entries.map((e) => e.id)).toEqual(['new'])
    expect(req.settings).toBeNull()
  })

  test('settings go along only when they changed', () => {
    const changed = { ...settings, updatedAt: '2026-12-07T09:30:00.000Z' }
    expect(buildSyncRequest({ entries, settings: changed, sync: { cursor: 1, lastSyncedAt: '2026-12-07T09:00:00.000Z' } }).settings).toBe(changed)
  })
})

test('syncNow posts the request with the bearer token and applies the answer', async () => {
  useApp.getState().logDrink({ drink: 'tea', amountMl: 300 })
  const remote = entry('from-watch', '2026-12-07T07:00:00.000Z')
  fetchMock.mockImplementation(() => json(200, { cursor: 9, entries: [remote], settings: null }))

  expect(await syncNow()).toBe(true)

  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe('http://api.test/api/sync')
  expect(init.method).toBe('POST')
  expect(init.headers.Authorization).toBe('Bearer tok')
  expect(sentBody()).toMatchObject({ cursor: 0, entries: [expect.objectContaining({ drink: 'tea' })] })
  expect(sentBody().status).toMatchObject({ todayMl: 300, goalMl: initial.settings.goalMl })
  const s = useApp.getState()
  expect(s.sync.cursor).toBe(9)
  expect(s.entries.map((e) => e.id)).toContain('from-watch')
  expect(useSyncStatus.getState().status).toBe('idle')
})

test('lastSyncedAt is the time before the request, so changes during it go out next time', async () => {
  const before = Date.now()
  let during = ''
  fetchMock.mockImplementationOnce(async () => {
    await new Promise((r) => setTimeout(r, 20))
    during = useApp.getState().logDrink({ drink: 'water', amountMl: 200 }).id
    return json(200, { cursor: 1, entries: [], settings: initial.settings })
  })
  await syncNow()
  const { lastSyncedAt } = useApp.getState().sync
  expect(Date.parse(lastSyncedAt!)).toBeLessThanOrEqual(before + 5)

  fetchMock.mockImplementationOnce(() => json(200, { cursor: 2, entries: [], settings: null }))
  await syncNow()
  expect(sentBody(1).entries.map((e: { id: string }) => e.id)).toEqual([during])
  expect(sentBody(1).cursor).toBe(1)
})

test('single flight: parallel calls share one request and queue one follow-up', async () => {
  let release: () => void = () => undefined
  fetchMock.mockImplementationOnce(() => new Promise<Response>((r) => (release = () => r(new Response(JSON.stringify({ cursor: 1, entries: [], settings: null }))))))
  fetchMock.mockImplementation(() => json(200, { cursor: 2, entries: [], settings: null }))

  const a = syncNow()
  const b = syncNow()
  const c = syncNow()
  expect(a).toBe(b)
  expect(b).toBe(c)
  await Promise.resolve()
  expect(fetchMock).toHaveBeenCalledTimes(1)
  release()
  await a
  expect(fetchMock).toHaveBeenCalledTimes(2)
  expect(useApp.getState().sync.cursor).toBe(2)
})

test('offline marks the status and keeps the cursor', async () => {
  fetchMock.mockRejectedValue(new TypeError('Network request failed'))
  expect(await syncNow()).toBe(false)
  expect(useSyncStatus.getState().status).toBe('offline')
  expect(useApp.getState().sync).toEqual({ cursor: 0, lastSyncedAt: null })
})

test('401 signs out locally and resets the sync state, local data stays', async () => {
  useApp.getState().logDrink({ drink: 'water', amountMl: 250 })
  useApp.setState({ sync: { cursor: 5, lastSyncedAt: '2026-12-07T09:00:00.000Z' } })
  fetchMock.mockImplementation(() => json(401, { error: 'Unauthorized' }))
  expect(await syncNow()).toBe(false)
  expect(useAuth.getState().token).toBeNull()
  expect(useApp.getState().sync).toEqual({ cursor: 0, lastSyncedAt: null })
  expect(useApp.getState().entries).toHaveLength(1)
})

test('the answer’s gift totals are kept for the balance and dropped on sign out', async () => {
  fetchMock.mockImplementation(() => json(200, { cursor: 1, entries: [], settings: null, gifts: { received: 40, sent: 15 } }))
  await syncNow()
  expect(useApp.getState().gifts).toEqual({ received: 40, sent: 15 })

  // An older server without gifts leaves them as they are.
  fetchMock.mockImplementation(() => json(200, { cursor: 2, entries: [], settings: null }))
  await syncNow()
  expect(useApp.getState().gifts).toEqual({ received: 40, sent: 15 })

  fetchMock.mockImplementation(() => json(401, { error: 'Unauthorized' }))
  await syncNow()
  expect(useApp.getState().gifts).toEqual({ received: 0, sent: 0 })
})

test('signed out: nothing is sent', async () => {
  useAuth.setState({ token: null })
  expect(await syncNow()).toBe(false)
  expect(fetchMock).not.toHaveBeenCalled()
})

describe('first sync after sign in (a fresh device)', () => {
  const account = { ...initial.settings, bunnyName: 'Mümmel', goalMl: 2600, updatedAt: '2026-12-01T08:00:00.000Z' }

  test('pulls the account settings even when this device changed its own later', async () => {
    useApp.getState().updateSettings({ bunnyName: 'Fresh', goalMl: 1500 })
    fetchMock.mockImplementation(() => json(200, { cursor: 3, entries: [], settings: account }))

    expect(await syncNow()).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(sentBody().settings).toBeNull()
    expect(useApp.getState().settings).toEqual(account)

    // Nothing is pushed later either, until the user changes something.
    await syncNow()
    expect(sentBody(1).settings).toBeNull()
  })

  test('an account without settings gets this device’s settings on the next sync', async () => {
    useApp.getState().updateSettings({ bunnyName: 'Fresh', goalMl: 1500 })
    fetchMock.mockImplementation(() => json(200, { cursor: 1, entries: [], settings: null }))

    expect(await syncNow()).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(sentBody(0).settings).toBeNull()
    expect(sentBody(1).settings).toMatchObject({ bunnyName: 'Fresh', goalMl: 1500 })
  })
})
