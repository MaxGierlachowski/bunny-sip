import { createFcm, type PushResult } from '@mxgi/app-kit/server'
import type { Lang, PushKind } from '../../shared/types.ts'

export type PushMessage = {
  title: string
  body: string
  data: { kind: PushKind | 'support'; friendId?: string }
  /** Android notification channel, friends by default. */
  channel?: 'friends' | 'support'
}
export type PushSender = { send(token: string, message: PushMessage): Promise<PushResult> }

/** Used when FIREBASE_SERVICE_ACCOUNT is not set. */
export const noPush: PushSender = { send: async () => 'ok' }

/** Android through Firebase. Sending never throws, a device that is gone answers 'gone'. */
export function fcmSender(serviceAccountJson: string, fetchFn?: typeof fetch): PushSender {
  const fcm = createFcm(serviceAccountJson, { fetch: fetchFn })
  return {
    send: (token, { title, body, data, channel = 'friends' }) =>
      fcm.send(token, { notification: { title, body }, data, android: { priority: 'HIGH', notification: { channel_id: channel } } }),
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
