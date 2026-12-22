import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import { create } from 'zustand'
import { useApp } from '@/store'
import { track } from './analytics'
import { ApiError, normalizeUrl, request, type RequestOptions } from './api'

/**
 * Optional account. The session (bearer token, email, server address) lives in the keychain / keystore
 * (expo-secure-store), on web in localStorage. Local data never depends on it: signing out keeps every drink.
 */
export type Session = { token: string | null; email: string | null; serverUrl: string }

const KEY = 'bunny-sip.session'
export const DEFAULT_SERVER_URL = normalizeUrl(process.env.EXPO_PUBLIC_API_URL ?? '')
/**
 * Store builds (App Store, Google Play) always talk to the official server: purchases are credited there, and a
 * changeable address only invites mistakes and phishing. The GitHub APK and dev builds keep the field for self-hosting.
 */
export const serverLocked = !!DEFAULT_SERVER_URL && (Platform.OS === 'ios' || process.env.EXPO_PUBLIC_STORE === 'play')

const vault =
  Platform.OS === 'web'
    ? {
        get: () => (typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY)),
        set: (value: string) => localStorage.setItem(KEY, value),
      }
    : {
        get: () => SecureStore.getItem(KEY),
        set: (value: string) => SecureStore.setItem(KEY, value),
      }

function load(): Session {
  try {
    const saved = JSON.parse(vault.get() ?? 'null') as Partial<Session> | null
    const serverUrl = serverLocked ? DEFAULT_SERVER_URL : saved?.serverUrl || DEFAULT_SERVER_URL
    // A token from another server is never sent to the official one.
    const token = serverUrl === (saved?.serverUrl || DEFAULT_SERVER_URL) ? (saved?.token ?? null) : null
    return { token, email: token ? (saved?.email ?? null) : null, serverUrl }
  } catch {
    return { token: null, email: null, serverUrl: DEFAULT_SERVER_URL }
  }
}

export const useAuth = create<Session>()(load)

function save(patch: Partial<Session>) {
  useAuth.setState(patch)
  try {
    vault.set(JSON.stringify(useAuth.getState()))
  } catch {
    // The session still works until the app restarts.
  }
}

/** Current account state for the UI. */
export function useSession() {
  const email = useAuth((s) => s.email)
  const signedIn = useAuth((s) => !!s.token)
  const serverUrl = useAuth((s) => s.serverUrl)
  return { email, signedIn, serverUrl }
}

/**
 * A token belongs to the server that issued it: changing the address signs out first (the old server's session is
 * revoked in the background), so the token is never sent to another server.
 */
export function setServerUrl(url: string) {
  if (serverLocked) return
  const serverUrl = normalizeUrl(url) || DEFAULT_SERVER_URL
  const { token, serverUrl: current } = useAuth.getState()
  if (serverUrl === current) return
  if (token) {
    void request(current, '/api/auth/sign-out', { method: 'POST', body: {}, token, timeoutMs: 5000 }).catch(() => undefined)
    signOutLocally()
  }
  save({ serverUrl })
}

/** Forgets the token on this device and the server cursor; entries and settings stay. */
export function signOutLocally() {
  save({ token: null })
  useApp.getState().resetSync()
}

/** A request with the bearer token. A 401 signs out locally before the error is rethrown. */
export async function authed<T>(path: string, options: Omit<RequestOptions, 'token'> = {}) {
  const { token, serverUrl } = useAuth.getState()
  if (!token) throw new ApiError('unauthorized', 401, 'Not signed in')
  try {
    return await request<T>(serverUrl, path, { ...options, token })
  } catch (e) {
    if (e instanceof ApiError && e.kind === 'unauthorized') signOutLocally()
    throw e
  }
}

type AuthAnswer = { token?: string; user?: { email: string; name: string } }

async function startSession(path: string, body: object, email: string) {
  const { serverUrl } = useAuth.getState()
  const { data, headers } = await request<AuthAnswer>(serverUrl, path, { method: 'POST', body })
  // The signed token from the header is preferred, the raw body token works too.
  const token = headers.get('set-auth-token') ?? data?.token
  if (!token) throw new ApiError('server', 200, 'No token in the answer')
  // A fresh cursor: the first sync uploads everything on this device and pulls the whole account.
  useApp.getState().resetSync()
  // Stored with the address it was issued by, even if the address field changed meanwhile.
  save({ token, email: data?.user?.email ?? email, serverUrl })
}

export async function signUp(email: string, password: string, name: string) {
  const address = email.trim().toLowerCase()
  await startSession('/api/auth/sign-up/email', { email: address, password, name: name.trim() || address.split('@')[0] }, address)
  track('signed_up')
}

export async function signIn(email: string, password: string) {
  const address = email.trim().toLowerCase()
  await startSession('/api/auth/sign-in/email', { email: address, password }, address)
  track('signed_in')
}

/** Work that needs the session one last time before a sign out, e.g. dropping this device's push token. */
const signOutHooks = new Set<() => Promise<unknown>>()
export function beforeSignOut(hook: () => Promise<unknown>): () => void {
  signOutHooks.add(hook)
  return () => signOutHooks.delete(hook)
}

/** Runs the sign out hooks (best effort), ends the server session (best effort) and signs out locally. */
export async function signOut() {
  await Promise.all([...signOutHooks].map((hook) => hook().catch(() => undefined)))
  await authed('/api/auth/sign-out', { method: 'POST', body: {}, timeoutMs: 5000 }).catch(() => undefined)
  signOutLocally()
}

/** Deletes the account and all its server data (GDPR). Data on this device stays. */
export async function deleteAccount() {
  await authed('/api/me', { method: 'DELETE' })
  signOutLocally()
}

/** Watch codes are 8 characters; dashes, spaces and lower case are ignored. */
export const normalizeUserCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)

/** Approves the code shown on the watch (RFC 8628): claim and check it, then approve. */
export async function approveWatch(userCode: string) {
  const code = normalizeUserCode(userCode)
  const { data } = await authed<{ status: string }>(`/api/auth/device?user_code=${encodeURIComponent(code)}`)
  if (data?.status !== 'pending') throw new ApiError('validation', 400, 'Code already used', data?.status)
  await authed('/api/auth/device/approve', { method: 'POST', body: { userCode: code } })
}
