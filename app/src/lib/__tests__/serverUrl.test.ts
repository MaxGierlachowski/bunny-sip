import { useApp } from '@/store'
import { isInsecureUrl, request } from '../api'
import { setServerUrl, signIn, useAuth } from '../auth'

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))

const fetchMock = jest.fn()
globalThis.fetch = fetchMock
const ok = () => Promise.resolve(new Response('{"token":"t"}', { status: 200, headers: { 'Content-Type': 'application/json' } }))

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockImplementation(ok)
})

test('https everywhere, plain http only for this device and private networks', () => {
  for (const url of ['https://bunny.example.com', 'https://bunny.example.com:8443/', 'http://localhost:8787', 'http://127.0.0.1:8787', 'http://10.0.2.2:8787', 'http://192.168.1.20', 'http://172.20.0.1', 'http://nas.local'])
    expect([url, isInsecureUrl(url)]).toEqual([url, false])
  for (const url of ['http://bunny.example.com', 'http://10.0.0.1.evil.com', 'http://10.0.0.1@evil.com', 'http://172.32.0.1', 'ftp://bunny.example.com', 'javascript:alert(1)', 'bunny.example.com'])
    expect([url, isInsecureUrl(url)]).toEqual([url, true])
})

test('release builds refuse insecure addresses before anything is sent', async () => {
  const global = globalThis as unknown as { __DEV__: boolean }
  const dev = global.__DEV__
  global.__DEV__ = false
  try {
    await expect(request('http://bunny.example.com', '/api/me', { token: 'secret' })).rejects.toMatchObject({ kind: 'config', code: 'INSECURE_URL' })
    expect(fetchMock).not.toHaveBeenCalled()
    await request('https://bunny.example.com', '/api/health')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  } finally {
    global.__DEV__ = dev
  }
})

test('changing the server address signs out and revokes the token at the server that issued it', () => {
  useAuth.setState({ token: 'tok', email: 'hop@example.com', serverUrl: 'https://a.example' })
  useApp.setState({ sync: { cursor: 7, lastSyncedAt: '2026-12-07T09:00:00.000Z' } })
  setServerUrl('https://a.example/')
  expect(useAuth.getState().token).toBe('tok')

  setServerUrl('https://evil.example')
  expect(useAuth.getState()).toMatchObject({ token: null, serverUrl: 'https://evil.example' })
  expect(useApp.getState().sync).toEqual({ cursor: 0, lastSyncedAt: null })
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(fetchMock.mock.calls[0][0]).toBe('https://a.example/api/auth/sign-out')
})

test('a token is stored with the address that issued it', async () => {
  useAuth.setState({ token: null, email: null, serverUrl: 'https://a.example' })
  const pending = signIn('hop@example.com', 'carrots123')
  useAuth.setState({ serverUrl: 'https://b.example' })
  await pending
  expect(useAuth.getState()).toMatchObject({ token: 't', serverUrl: 'https://a.example' })
})

test('store builds keep the official server: a saved address and its token are ignored, changes do nothing', () => {
  const env = { ...process.env }
  process.env.EXPO_PUBLIC_API_URL = 'https://bunny.official.example'
  process.env.EXPO_PUBLIC_STORE = 'play'
  jest.doMock('expo-secure-store', () => ({
    getItem: () => JSON.stringify({ token: 'old', email: 'hop@example.com', serverUrl: 'https://own.example' }),
    setItem: () => undefined,
  }))
  try {
    jest.isolateModules(() => {
      const auth = jest.requireActual<typeof import('../auth')>('../auth')
      expect(auth.serverLocked).toBe(true)
      expect(auth.useAuth.getState()).toMatchObject({ token: null, email: null, serverUrl: 'https://bunny.official.example' })
      auth.setServerUrl('https://own.example')
      expect(auth.useAuth.getState().serverUrl).toBe('https://bunny.official.example')
    })
  } finally {
    process.env = env
    jest.dontMock('expo-secure-store')
  }
})
