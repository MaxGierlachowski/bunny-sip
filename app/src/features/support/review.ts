import * as StoreReview from 'expo-store-review'
import { Linking, Platform } from 'react-native'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { shouldAskForReview } from '@shared/index.ts'
import { useApp } from '@/store'
import { storage } from '@/store/storage'

/**
 * The store's own rating dialog after a success (goal reached, weekly trail done). shared/review.ts decides when;
 * the store may still decide not to show it, and we never learn whether the user rated.
 */
const useReview = create<{ asks: number[] }>()(persist(() => ({ asks: [] as number[] }), { name: 'bunny-sip-review', storage }))

let askedThisSession = false

export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=io.mxgi.bunnysip'

export async function askForReviewAfterSuccess(now = Date.now()) {
  const entries = useApp.getState().entries.filter((e) => !e.deletedAt)
  const activeDays = new Set(entries.map((e) => e.loggedAt.slice(0, 10))).size
  const history = { asks: useReview.getState().asks, activeDays, entries: entries.length, askedThisSession }
  if (!shouldAskForReview(history, now) || !(await StoreReview.isAvailableAsync().catch(() => false))) return
  askedThisSession = true
  useReview.setState((s) => ({ asks: [...s.asks, now].slice(-10) }))
  await StoreReview.requestReview().catch(() => undefined)
}

/** "Rate Bunny Sip" in Settings opens the store page (the in-app dialog must not hang on a button). */
export const canOpenStorePage = Platform.OS === 'android'
export const openStorePage = () => Linking.openURL(PLAY_STORE_URL)
