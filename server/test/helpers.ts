import { createApp } from '../src/app.ts'
import { openDb } from '../src/db.ts'
import type { DrinkEntry, Settings, SyncRequest, SyncResponse } from '../../shared/types.ts'

export type App = Awaited<ReturnType<typeof createApp>>

export async function testApp() {
  const db = openDb(':memory:')
  const app = await createApp(db, { secret: 'test-secret-that-is-long-enough-1234567890', log: false })
  return { app, db }
}

export function post(app: App, path: string, body: unknown, token?: string) {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (token) headers.authorization = `Bearer ${token}`
  return app.request(path, { method: 'POST', headers, body: JSON.stringify(body) })
}

export function get(app: App, path: string, token?: string) {
  return app.request(path, { headers: token ? { authorization: `Bearer ${token}` } : {} })
}

let n = 0
/** Signs up a fresh user and returns the bearer token from the set-auth-token header. */
export async function signUp(app: App, email = `bunny${++n}@example.com`, password = 'carrots123') {
  const res = await post(app, '/api/auth/sign-up/email', { email, password, name: 'Bunny' })
  if (res.status !== 200) throw new Error(`sign up failed: ${res.status} ${await res.text()}`)
  const token = res.headers.get('set-auth-token')
  if (!token) throw new Error('no set-auth-token header')
  return { token, email, password, body: (await res.json()) as { token: string; user: { id: string; email: string } } }
}

export async function syncAs(app: App, token: string, req: SyncRequest) {
  const res = await post(app, '/api/sync', req, token)
  if (res.status !== 200) throw new Error(`sync failed: ${res.status} ${await res.text()}`)
  return (await res.json()) as SyncResponse
}

export function entry(id: string, patch: Partial<DrinkEntry> = {}): DrinkEntry {
  return {
    id,
    drink: 'water',
    amountMl: 250,
    loggedAt: '2026-12-07T08:00:00.000Z',
    updatedAt: '2026-12-07T08:00:00.000Z',
    deletedAt: null,
    ...patch,
  }
}

export function settings(patch: Partial<Settings> = {}): Settings {
  return {
    goalMl: 2000,
    units: 'ml',
    dayStart: '04:00',
    wake: '07:00',
    sleep: '23:00',
    reminders: { enabled: true, intervalMin: 90, smart: true },
    bunnyName: 'Hops',
    outfit: null,
    cups: [{ id: 'glass', name: 'Glass', drink: 'water', amountMl: 250 }],
    updatedAt: '2026-12-07T08:00:00.000Z',
    ...patch,
  }
}
