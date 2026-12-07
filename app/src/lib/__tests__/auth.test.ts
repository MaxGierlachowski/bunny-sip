import { useApp } from '@/store'
import { ApiError } from '../api'
import { approveWatch, deleteAccount, normalizeUserCode, signIn, signOut, signUp, useAuth } from '../auth'

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))
const mockVault = new Map<string, string>()
jest.mock('expo-secure-store', () => ({
  getItem: (k: string) => mockVault.get(k) ?? null,
  setItem: (k: string, v: string) => void mockVault.set(k, v),
}))

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } }))

const fetchMock = jest.fn()
globalThis.fetch = fetchMock

beforeEach(() => {
  fetchMock.mockReset()
  mockVault.clear()
  useAuth.setState({ token: null, email: null, serverUrl: 'http://api.test' })
})

test('sign up stores the signed token from the header in the secure store and resets the cursor', async () => {
  useApp.setState({ sync: { cursor: 3, lastSyncedAt: '2026-12-07T09:00:00.000Z' } })
  fetchMock.mockImplementation(() => json(200, { token: 'raw', user: { email: 'hop@example.com', name: 'Hop' } }, { 'set-auth-token': 'signed.token' }))
  await signUp(' Hop@Example.com ', 'carrots123', 'Hop')

  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe('http://api.test/api/auth/sign-up/email')
  expect(JSON.parse(init.body)).toEqual({ email: 'hop@example.com', password: 'carrots123', name: 'Hop' })
  expect(init.headers['expo-origin']).toBe('bunnysip://')
  expect(useAuth.getState()).toMatchObject({ token: 'signed.token', email: 'hop@example.com' })
  expect(JSON.parse(mockVault.get('bunny-sip.session')!)).toMatchObject({ token: 'signed.token' })
  expect(useApp.getState().sync).toEqual({ cursor: 0, lastSyncedAt: null })
})

test('sign in falls back to the body token; wrong password is a typed error', async () => {
  fetchMock.mockImplementationOnce(() => json(200, { token: 'raw', user: { email: 'hop@example.com' } }))
  await signIn('hop@example.com', 'carrots123')
  expect(useAuth.getState().token).toBe('raw')

  useAuth.setState({ token: null })
  fetchMock.mockImplementationOnce(() => json(401, { message: 'Invalid email or password', code: 'INVALID_EMAIL_OR_PASSWORD' }))
  await expect(signIn('hop@example.com', 'nope')).rejects.toMatchObject({ kind: 'unauthorized', code: 'INVALID_EMAIL_OR_PASSWORD' })
  expect(useAuth.getState().token).toBeNull()
})

test('offline and missing server are typed errors', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'))
  await expect(signIn('hop@example.com', 'carrots123')).rejects.toMatchObject({ kind: 'offline' })
  useAuth.setState({ serverUrl: '' })
  await expect(signIn('hop@example.com', 'carrots123')).rejects.toBeInstanceOf(ApiError)
})

test('sign out ends the server session, forgets the token and keeps local entries', async () => {
  useAuth.setState({ token: 'tok', email: 'hop@example.com' })
  useApp.getState().logDrink({ drink: 'water', amountMl: 250 })
  const count = useApp.getState().entries.length
  fetchMock.mockImplementation(() => json(200, { success: true }))
  await signOut()
  expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/auth/sign-out')
  expect(useAuth.getState().token).toBeNull()
  expect(useApp.getState().entries).toHaveLength(count)
})

test('delete account calls DELETE /api/me with the token', async () => {
  useAuth.setState({ token: 'tok' })
  fetchMock.mockImplementation(() => json(200, { ok: true }))
  await deleteAccount()
  expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/me')
  expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'DELETE', headers: expect.objectContaining({ Authorization: 'Bearer tok' }) })
  expect(useAuth.getState().token).toBeNull()
})

test('watch codes ignore dashes, spaces and case', () => {
  expect(normalizeUserCode('xq6h-lv8w')).toBe('XQ6HLV8W')
  expect(normalizeUserCode(' XQ6H LV8W 99')).toBe('XQ6HLV8W')
})

test('approveWatch claims the code, then approves it', async () => {
  useAuth.setState({ token: 'tok' })
  fetchMock
    .mockImplementationOnce(() => json(200, { user_code: 'XQ6HLV8W', status: 'pending', client_id: 'bunny-sip-wear' }))
    .mockImplementationOnce(() => json(200, { success: true }))
  await approveWatch('xq6h-lv8w')
  expect(fetchMock.mock.calls[0][0]).toBe('http://api.test/api/auth/device?user_code=XQ6HLV8W')
  expect(fetchMock.mock.calls[0][1].method).toBe('GET')
  expect(fetchMock.mock.calls[1][0]).toBe('http://api.test/api/auth/device/approve')
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ userCode: 'XQ6HLV8W' })
})
