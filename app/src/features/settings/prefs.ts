import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { setHapticsEnabled } from '@/lib/haptics'
import { storage } from '@/store/storage'

/** Device-only preferences that do not sync (Settings has no field for them). */
type Prefs = { haptics: boolean; setHaptics: (on: boolean) => void }

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      haptics: true,
      setHaptics: (haptics) => {
        setHapticsEnabled(haptics)
        set({ haptics })
      },
    }),
    { name: 'bunny-sip-prefs', storage, onRehydrateStorage: () => (s) => setHapticsEnabled(s?.haptics ?? true) },
  ),
)
