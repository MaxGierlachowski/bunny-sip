import { createSign } from 'node:crypto'
import type { Lang, PushKind } from '../../shared/types.ts'

export type PushMessage = {
  title: string
  body: string
  data: { kind: PushKind | 'support'; friendId?: string }
  /** Android notification channel, friends by default. */
  channel?: 'friends' | 'support'
}
export type PushResult = 'ok' | 'invalid' | 'error'
export type PushSender = { send(token: string, message: PushMessage): Promise<PushResult> }

/** Used when FIREBASE_SERVICE_ACCOUNT is not set. */
export const noPush: PushSender = { send: async () => 'ok' }

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'

type ServiceAccount = { project_id: string; client_email: string; private_key: string }

function parseServiceAccount(json: string): ServiceAccount {
  try {
    const account = JSON.parse(json) as ServiceAccount
    if (account.project_id && account.client_email && account.private_key) return account
  } catch {
    // The error message would quote the key.
  }
  throw new Error('FIREBASE_SERVICE_ACCOUNT must be the service account JSON (project_id, client_email, private_key)')
}

/** Firebase Cloud Messaging HTTP v1. The OAuth access token is cached until a minute before it expires. */
export function fcmSender(serviceAccountJson: string, fetchFn: typeof fetch = fetch): PushSender {
  const account = parseServiceAccount(serviceAccountJson)
  const sendUrl = `https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`
  let cached: Promise<{ token: string; expiresAt: number }> | undefined

  async function exchange() {
    const now = Math.floor(Date.now() / 1000)
    const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const claims = { iss: account.client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 }
    const unsigned = `${part({ alg: 'RS256', typ: 'JWT' })}.${part(claims)}`
    const signature = createSign('RSA-SHA256').update(unsigned).sign(account.private_key, 'base64url')
    const res = await fetchFn(TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
    })
    if (!res.ok) throw new Error(`FCM token exchange failed: ${res.status}`)
    const body = (await res.json()) as { access_token: string; expires_in: number }
    return { token: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 }
  }

  async function accessToken() {
    if (cached) {
      const current = cached
      const token = await current.catch(() => null)
      if (token && token.expiresAt > Date.now() + 60_000) return token.token
      if (cached === current) cached = undefined
    }
    cached ??= exchange()
    return (await cached).token
  }

  return {
    async send(token, { title, body, data, channel = 'friends' }) {
      try {
        const res = await fetchFn(sendUrl, {
          method: 'POST',
          headers: { authorization: `Bearer ${await accessToken()}`, 'content-type': 'application/json' },
          body: JSON.stringify({
            message: { token, notification: { title, body }, data, android: { priority: 'HIGH', notification: { channel_id: channel } } },
          }),
        })
        if (res.ok) return 'ok'
        if (res.status === 401) cached = undefined
        const error = await res.text()
        if (res.status === 404 || error.includes('UNREGISTERED') || (error.includes('INVALID_ARGUMENT') && /token/i.test(error))) return 'invalid'
        console.error(`FCM send failed: ${res.status}`)
      } catch (error) {
        console.error(`FCM send failed: ${error instanceof Error ? error.message : 'unknown error'}`)
      }
      return 'error'
    },
  }
}

/** FCM when FIREBASE_SERVICE_ACCOUNT is set, otherwise push is off. */
export function pushSenderFromEnv(serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT): PushSender {
  if (serviceAccount) return fcmSender(serviceAccount)
  console.log('FIREBASE_SERVICE_ACCOUNT is not set: push notifications are off.')
  return noPush
}

const coins = (n: number, lang: Lang) => (lang === 'de' ? `${n} ${n === 1 ? 'Münze' : 'Münzen'}` : `${n} ${n === 1 ? 'coin' : 'coins'}`)

const TEXTS: Record<Lang, Record<PushKind, (n: number) => string>> = {
  de: {
    request: () => 'Möchte mit dir befreundet sein.',
    accepted: () => 'Hat deine Freundschaftsanfrage angenommen.',
    drink: (ml) => `Hat gerade ${ml} ml getrunken. Trink doch mit!`,
    goal: () => 'Hat das Tagesziel geschafft!',
    gift: (n) => `Hat dir ${coins(n, 'de')} geschenkt.`,
    nudge: () => 'Stupst dich an: Zeit für einen Schluck!',
  },
  en: {
    request: () => 'Wants to be friends.',
    accepted: () => 'Accepted your friend request.',
    drink: (ml) => `Just drank ${ml} ml. Join in!`,
    goal: () => "Reached today's goal!",
    gift: (n) => `Sent you ${coins(n, 'en')}.`,
    nudge: () => 'Nudges you: time for a sip!',
  },
}

/** Notification body; the title is the sender's name. `n` is the drink in ml or the gift in coins. */
export function pushBody(kind: PushKind, lang: Lang, n = 0) {
  return TEXTS[lang][kind](n)
}

const inFlight = new Set<Promise<void>>()

/** Runs a push in the background: never awaited by the request, errors are logged. */
export function background(task: Promise<unknown>) {
  const tracked: Promise<void> = task
    .then(() => undefined, (error: unknown) => console.error('push failed', error instanceof Error ? error.message : error))
    .finally(() => inFlight.delete(tracked))
  inFlight.add(tracked)
}

/** Resolves once every background push has finished (tests). */
export async function pushesSettled() {
  while (inFlight.size > 0) await Promise.all(inFlight)
}
