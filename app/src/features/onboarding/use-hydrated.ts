import { useSyncExternalStore } from 'react'

type PersistedStore = { persist: { onFinishHydration: (listener: () => void) => () => void; hasHydrated: () => boolean } }

/** True once a persisted store has been read from disk, so the onboarding gate and the analytics question never flash. */
export function useHydrated(store: PersistedStore): boolean {
  return useSyncExternalStore(store.persist.onFinishHydration, store.persist.hasHydrated, () => true)
}
