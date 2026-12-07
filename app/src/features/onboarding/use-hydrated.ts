import { useSyncExternalStore } from 'react'
import { useApp } from '@/store'

/** True once the persisted store has been read from disk, so the onboarding gate never flashes. */
export function useHydrated(): boolean {
  return useSyncExternalStore(useApp.persist.onFinishHydration, useApp.persist.hasHydrated, () => true)
}
