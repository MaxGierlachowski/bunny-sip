import { router, useIsFocused } from 'expo-router'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { FriendRelation, FriendSearchResponse, FriendsResponse, GiftTotals } from '@shared/index.ts'
import type { RequestOptions } from '@/lib/api'
import { authed, useAuth } from '@/lib/auth'
import { friendPush, listenToNotifications, listenToResponses } from '@/lib/notifications'
import { syncNow } from '@/lib/sync'
import { useApp } from '@/store'
import { storage } from '@/store/storage'

/**
 * Friends, requests and gifts from GET /api/friends. The last answer is kept on the device so the screens render
 * at once; it is refreshed on focus, on foreground, after every change and when a friend push arrives.
 */
type FriendsState = { data: FriendsResponse | null; loading: boolean; failed: boolean }

export const useFriends = create<FriendsState>()(
  persist((): FriendsState => ({ data: null, loading: false, failed: false }), {
    name: 'bunny-sip-friends',
    storage,
    partialize: (s) => ({ data: s.data }),
    // A load that finished before the stored copy was read wins.
    merge: (stored, current) => ({ ...current, data: current.data ?? (stored as Partial<FriendsState> | undefined)?.data ?? null }),
  }),
)

/** A focus or foreground refresh within this time after the last load is skipped. */
const STALE_MS = 30_000
let loadedAt = 0
let running: Promise<void> | null = null
let again = false

async function load() {
  const token = useAuth.getState().token
  useFriends.setState({ loading: true })
  try {
    const { data } = await authed<FriendsResponse>('/api/friends')
    // Signed out or into another account meanwhile: this answer is not theirs.
    if (useAuth.getState().token !== token) return
    loadedAt = Date.now()
    useFriends.setState({ data, failed: false })
  } catch {
    useFriends.setState({ failed: true })
  } finally {
    useFriends.setState({ loading: false })
  }
}

/** Loads the friends when signed in. One load at a time; `force` runs once more after a running one. */
export function refreshFriends(force = false): Promise<void> {
  if (!useAuth.getState().token) return Promise.resolve()
  if (running) {
    again ||= force
    return running
  }
  if (!force && Date.now() - loadedAt < STALE_MS) return Promise.resolve()
  running = (async () => {
    do {
      again = false
      await load()
    } while (again)
  })().finally(() => {
    running = null
  })
  return running
}

/** Refreshes whenever the calling screen comes into view. */
export function useFriendsRefresh() {
  const focused = useIsFocused()
  useEffect(() => {
    if (focused) void refreshFriends()
  }, [focused])
}

/** A change on the server, then a fresh friends list. */
async function change<T>(path: string, options: Omit<RequestOptions, 'token'>) {
  const { data } = await authed<T>(path, options)
  await refreshFriends(true)
  return data
}

const id = (userId: string) => encodeURIComponent(userId)

/** Exact e-mail match only. */
export async function searchFriend(email: string) {
  const { data } = await authed<FriendSearchResponse>('/api/friends/search', { method: 'POST', body: { email: email.trim().toLowerCase() } })
  return data
}

export const sendRequest = (userId: string) => change<{ relation: FriendRelation }>('/api/friends/requests', { method: 'POST', body: { userId } })
export const acceptRequest = (userId: string) => change(`/api/friends/requests/${id(userId)}/accept`, { method: 'POST' })
export const declineRequest = (userId: string) => change(`/api/friends/requests/${id(userId)}/decline`, { method: 'POST' })
/** Removes a friend or takes back an own request. */
export const removeFriend = (userId: string) => change(`/api/friends/${id(userId)}`, { method: 'DELETE' })
export const nudgeFriend = (userId: string) => authed(`/api/friends/${id(userId)}/nudge`, { method: 'POST' })

/** Sends coins; the balance uses the totals the server answers with right away. */
export async function sendGift(userId: string, amount: number) {
  const { gifts } = await change<{ gifts: GiftTotals }>(`/api/friends/${id(userId)}/gift`, { method: 'POST', body: { amount } })
  useApp.getState().setGifts(gifts)
  return gifts
}

/** A friend push: fresh friends, and a sync for a gift (the totals come with it). */
function onFriendPush(data: Record<string, unknown>) {
  const push = friendPush(data)
  if (!push) return false
  void refreshFriends(true)
  if (push.kind === 'gift') void syncNow()
  return true
}

/**
 * Keeps the friends fresh: on start, sign in (a new account starts empty), foreground and friend pushes.
 * Tapping a friend push opens the Friends tab, also when it launched the app. Returns a cleanup function.
 */
export function startFriends(): () => void {
  const offAuth = useAuth.subscribe((s, prev) => {
    if (s.token === prev.token) return
    loadedAt = 0
    useFriends.setState({ data: null, failed: false })
    void refreshFriends(true)
  })
  const appState = AppState.addEventListener('change', (state) => state === 'active' && void refreshFriends())
  const offReceived = listenToNotifications(onFriendPush)
  const offResponses = listenToResponses((_action, _id, data) => onFriendPush(data) && router.navigate('/friends'))
  void refreshFriends(true)
  return () => {
    offAuth()
    appState.remove()
    offReceived()
    offResponses()
  }
}
