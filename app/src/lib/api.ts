import { Platform } from 'react-native'

/**
 * Tiny JSON fetch client for the Bunny Sip API (server/README.md). Every failure becomes an ApiError with a kind
 * the UI can act on. Signed-in calls go through `authed()` in ./auth, which adds the token and signs out on 401.
 */

export type ApiErrorKind =
  /** No connection, DNS failure or timeout: try again later. */
  | 'offline'
  /** 401: the token is missing, invalid or expired. */
  | 'unauthorized'
  /** 400, 409, 413, 422: the request was refused as it is. */
  | 'validation'
  /** 429: too many requests. */
  | 'rateLimited'
  /** No server address set. */
  | 'config'
  /** 5xx or anything unexpected. */
  | 'server'

export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    readonly status: number,
    message: string,
    /** Machine readable code from the server, e.g. USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL or invalid_request. */
    readonly code?: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'DELETE'
  body?: unknown
  token?: string | null
  timeoutMs?: number
  headers?: Record<string, string>
}

/** Native apps send no Origin; Better Auth's Expo plugin takes this header instead (a trusted origin on the server). */
export const APP_ORIGIN = 'bunnysip://'

const kindOf = (status: number): ApiErrorKind =>
  status === 401 ? 'unauthorized' : status === 429 ? 'rateLimited' : status >= 400 && status < 500 ? 'validation' : 'server'

/** "https://bunny.example.com/" -> "https://bunny.example.com". */
export const normalizeUrl = (url: string) => url.trim().replace(/\/+$/, '')

/** This device or a private network (a server at home, the Android emulator host 10.0.2.2). */
function isLocalHost(host: string) {
  if (host === 'localhost' || host === '[::1]' || host.endsWith('.local')) return true
  const ip = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host)
  if (!ip) return false
  const [a, b] = [Number(ip[1]), Number(ip[2])]
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31)
}

/** Passwords and tokens only travel over https; plain http is fine for local servers only. Other schemes are refused. */
export function isInsecureUrl(url: string) {
  const match = /^(https?):\/\/(\[[^\]]*\]|[^/:?#@]*)(?::\d+)?(?:[/?#]|$)/i.exec(normalizeUrl(url))
  if (!match) return true
  return match[1].toLowerCase() !== 'https' && !isLocalHost(match[2].toLowerCase())
}

/** Sends a JSON request and returns the parsed body and the response headers. */
export async function request<T>(baseUrl: string, path: string, { method = 'GET', body, token, timeoutMs = 15_000, headers }: RequestOptions = {}) {
  if (!baseUrl) throw new ApiError('config', 0, 'No server address')
  // Release builds refuse plain http to the internet (Android blocks it too); dev builds may use any address.
  if (!__DEV__ && isInsecureUrl(baseUrl)) throw new ApiError('config', 0, 'The server address must start with https://', 'INSECURE_URL')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let res: Response
  try {
    res = await fetch(`${normalizeUrl(baseUrl)}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(Platform.OS !== 'web' && { 'expo-origin': APP_ORIGIN }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (e) {
    throw new ApiError('offline', 0, controller.signal.aborted ? 'Timeout' : String((e as Error)?.message ?? e))
  } finally {
    clearTimeout(timer)
  }
  const text = await res.text().catch(() => '')
  let data: any = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  if (!res.ok) {
    const message = data?.message ?? data?.error_description ?? data?.error ?? `HTTP ${res.status}`
    throw new ApiError(kindOf(res.status), res.status, String(message), data?.code ?? (typeof data?.error === 'string' ? data.error : undefined))
  }
  return { data: data as T, headers: res.headers }
}
