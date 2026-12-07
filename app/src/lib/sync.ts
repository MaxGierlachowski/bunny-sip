import { AppState as RNAppState } from 'react-native'
import { create } from 'zustand'
import { changedSince, friendStatus, type SyncRequest, type SyncResponse } from '@shared/index.ts'
import { useApp, type AppState } from '@/store'
import { ApiError } from './api'
import { authed, useAuth } from './auth'

/**
 * Pull/push sync (PLAN 4.2): send everything changed since lastSyncedAt with the server cursor, merge the answer.
 * One sync at a time; a request while one runs queues exactly one more run.
 */
export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error'

export const useSyncStatus = create<{ status: SyncStatus; error: string | null }>()(() => ({ status: 'idle', error: null }))

const MAX_ENTRIES = 1000
export const DEBOUNCE_MS = 3000
const RETRY_MS = [5_000, 15_000, 60_000, 300_000]

/**
 * The request for the current state: changed entries, settings only when they changed, the server cursor.
 * The first sync (after sign in or sign up) sends no settings: it pulls the account's settings instead, so a fresh
 * device never overwrites them. Only an account without settings gets this device's, on the next sync.
 * Every request carries today's numbers for friends (status).
 */
export function buildSyncRequest({ entries, settings, sync }: Pick<AppState, 'entries' | 'settings' | 'sync'>, now = new Date()): SyncRequest {
  const settingsChanged = !!sync.lastSyncedAt && Date.parse(settings.updatedAt) > Date.parse(sync.lastSyncedAt)
  return {
    cursor: sync.cursor,
    entries: changedSince(entries, sync.lastSyncedAt),
    settings: settingsChanged ? settings : null,
    status: friendStatus(entries, settings, now),
  }
}

/** True while applySync runs, so the store subscription does not treat merged rows as local changes. */
let applying = false

function apply(response: SyncResponse, syncedAt: string | null, firstSync: boolean) {
  applying = true
  try {
    useApp.getState().applySync(response, syncedAt as string, firstSync)
  } finally {
    applying = false
  }
}

let running: Promise<boolean> | null = null
/** Set while a sync runs to run once more right after it. */
let queued = false

async function syncOnce(): Promise<boolean> {
  if (!useAuth.getState().token) {
    useSyncStatus.setState({ status: 'idle', error: null })
    return false
  }
  // Captured before reading the store: anything changed while the request runs is newer and goes out next time.
  // One ms earlier, so a change in the very same millisecond is not lost (re-sending is harmless).
  const startedAt = new Date(Date.now() - 1).toISOString()
  const state = useApp.getState()
  const firstSync = !state.sync.lastSyncedAt
  const { cursor, entries, settings, status } = buildSyncRequest(state)
  useSyncStatus.setState({ status: 'syncing', error: null })
  try {
    // The server takes at most 1000 entries per request; larger backlogs go in chunks, the last one marks the sync done.
    let next = cursor
    for (let i = 0; i === 0 || i < entries.length; i += MAX_ENTRIES) {
      const last = i + MAX_ENTRIES >= entries.length
      const body: SyncRequest = { cursor: next, entries: entries.slice(i, i + MAX_ENTRIES), settings: i === 0 ? settings : null, status }
      const { data } = await authed<SyncResponse>('/api/sync', { method: 'POST', body })
      apply(data, last ? startedAt : useApp.getState().sync.lastSyncedAt, firstSync && i === 0)
      // A new account has no settings yet: push this device's right away.
      if (firstSync && i === 0 && !data.settings) queued = true
      next = data.cursor
    }
    useSyncStatus.setState({ status: 'idle', error: null })
    return true
  } catch (e) {
    const kind = e instanceof ApiError ? e.kind : 'server'
    useSyncStatus.setState({ status: kind === 'offline' ? 'offline' : kind === 'unauthorized' ? 'idle' : 'error', error: (e as Error).message })
    return false
  }
}

/** Syncs now. Calls while a sync runs share it and trigger one follow-up run. Resolves true on success. */
export function syncNow(): Promise<boolean> {
  if (running) {
    queued = true
    return running
  }
  running = (async () => {
    let ok: boolean
    do {
      queued = false
      ok = await syncOnce()
    } while (queued && ok)
    return ok
  })().finally(() => {
    running = null
    afterRun()
  })
  return running
}

let debounce: ReturnType<typeof setTimeout> | undefined
let retry: ReturnType<typeof setTimeout> | undefined
let failures = 0

function schedule(ms: number) {
  clearTimeout(debounce)
  debounce = setTimeout(() => void syncNow(), ms)
}

/** Offline: retry with backoff (5 s, 15 s, 1 min, then every 5 min). */
function afterRun() {
  clearTimeout(retry)
  if (useSyncStatus.getState().status !== 'offline') {
    failures = 0
    return
  }
  retry = setTimeout(() => void syncNow(), RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)])
}

/**
 * Automatic sync: on start, on sign in, when the app comes to the foreground and 3 s after local changes.
 * Returns a cleanup function.
 */
export function startAutoSync(): () => void {
  const signedIn = () => !!useAuth.getState().token
  const offStore = useApp.subscribe((s, prev) => {
    if (applying || !signedIn()) return
    if (s.entries !== prev.entries || s.settings !== prev.settings) schedule(DEBOUNCE_MS)
  })
  const offAuth = useAuth.subscribe((s, prev) => {
    if (s.token && s.token !== prev.token) void syncNow()
  })
  const appState = RNAppState.addEventListener('change', (state) => {
    if (state === 'active' && signedIn()) void syncNow()
  })
  if (signedIn()) void syncNow()
  return () => {
    offStore()
    offAuth()
    appState.remove()
    clearTimeout(debounce)
    clearTimeout(retry)
  }
}

/** Sync state for the UI. */
export function useSync() {
  const { status, error } = useSyncStatus()
  const lastSyncedAt = useApp((s) => s.sync.lastSyncedAt)
  return { status, error, lastSyncedAt }
}
