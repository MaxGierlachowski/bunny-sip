import { router } from 'expo-router'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { PlusStatus } from '@shared/index.ts'
import { useApp } from '@/store'
import { storage } from '@/store/storage'

/** Where a Plus sheet or paywall was opened from; sent along for the paywall copy and analytics. */
export type PlusPlacement = 'onboarding' | 'settings' | 'legendary' | 'buddy' | 'emote' | 'widget' | 'bonus' | 'challenges' | 'upsell' | 'shop'

/** Plus stays on this long past a cached expiry, so a phone offline at renewal keeps it. */
const GRACE_MS = 3 * 86_400_000
const NONE: PlusStatus = { active: false, until: null, plan: null, trial: false }

/** The weekly soft upsell: the week and day it was shown, and whether it was closed. */
export type UpsellSeen = { week: string; day: string; closed: boolean }

/**
 * The device's own view of Plus, from the store SDK (src/lib/purchases), cached for offline starts and the widget,
 * and when the weekly upsell card was shown.
 */
type PlusState = { device: PlusStatus; setDevice: (status: PlusStatus) => void; upsell: UpsellSeen | null; setUpsell: (upsell: UpsellSeen) => void }

export const usePlusStore = create<PlusState>()(
  persist(
    (set) => ({ device: NONE, setDevice: (device) => set({ device }), upsell: null, setUpsell: (upsell) => set({ upsell }) }),
    { name: 'bunny-sip-plus', storage },
  ),
)

const current = (status: PlusStatus | null | undefined, now: number) =>
  !!status?.active && (!status.until || Date.parse(status.until) + GRACE_MS > now)

/** Plus is active when the store SDK on this device or the server (bought on another device) says so. */
export function isPlusActive(now = Date.now()): boolean {
  return current(usePlusStore.getState().device, now) || current(useApp.getState().store?.plus, now)
}

export function usePlus(): boolean {
  // Checked inside the selectors, so a render stays pure and re-renders only when the answer changes.
  const device = usePlusStore((s) => current(s.device, Date.now()))
  const server = useApp((s) => current(s.store?.plus, Date.now()))
  return device || server
}

/** Opens the Plus sheet for a tapped item, or the full paywall when no item is given. */
export function openPlus(placement: PlusPlacement, item?: string) {
  router.push({ pathname: '/plus', params: item ? { placement, item } : { placement } })
}
