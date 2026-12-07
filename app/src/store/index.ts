import '@/lib/polyfills'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  defaultSettings,
  editEntry,
  mergeEntries,
  mergeSettings,
  newEntry,
  restoreEntry,
  softDelete,
  type DrinkEntry,
  type DrinkId,
  type EntryPatch,
  type Settings,
  type SyncResponse,
} from '@shared/index.ts'
import { lang } from '@/lib/lang'
import { storage } from './storage'

/**
 * The single app store. Everything lives on the device first; sync (src/lib/sync.ts) pushes what changed
 * after lastSyncedAt and merges the server answer with applySync.
 */
export type AppState = {
  entries: DrinkEntry[]
  settings: Settings
  onboarded: boolean
  /** Day key whose goal celebration was already shown. */
  celebratedDay: string | null
  /** Achievement ids the user has already been told about. */
  seenAchievements: string[]
  sync: { cursor: number; lastSyncedAt: string | null }

  logDrink: (input: { drink: DrinkId; amountMl: number; loggedAt?: Date | string }) => DrinkEntry
  updateEntry: (id: string, patch: EntryPatch) => void
  deleteEntry: (id: string) => void
  restoreEntry: (id: string) => void
  updateSettings: (patch: Partial<Omit<Settings, 'updatedAt'>>) => void
  completeOnboarding: () => void
  markCelebrated: (dayKey: string) => void
  markAchievementsSeen: (ids: string[]) => void
  applySync: (response: SyncResponse, syncedAt: string) => void
  /** Sign out: keeps local data but forgets the server state, so the next account starts fresh. */
  resetSync: () => void
}

const now = () => new Date()

const changeEntry = (entries: DrinkEntry[], id: string, change: (e: DrinkEntry) => DrinkEntry) =>
  entries.map((e) => (e.id === id ? change(e) : e))

export const useApp = create<AppState>()(
  persist(
    (set) => ({
      entries: [],
      settings: defaultSettings(now(), lang),
      onboarded: false,
      celebratedDay: null,
      seenAchievements: [],
      sync: { cursor: 0, lastSyncedAt: null },

      logDrink: (input) => {
        const entry = newEntry(input, now())
        set((s) => ({ entries: [...s.entries, entry] }))
        return entry
      },
      updateEntry: (id, patch) => set((s) => ({ entries: changeEntry(s.entries, id, (e) => editEntry(e, patch, now())) })),
      deleteEntry: (id) => set((s) => ({ entries: changeEntry(s.entries, id, (e) => softDelete(e, now())) })),
      restoreEntry: (id) => set((s) => ({ entries: changeEntry(s.entries, id, (e) => restoreEntry(e, now())) })),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch, updatedAt: now().toISOString() } })),
      completeOnboarding: () => set({ onboarded: true }),
      markCelebrated: (dayKey) => set({ celebratedDay: dayKey }),
      markAchievementsSeen: (ids) => set((s) => ({ seenAchievements: [...new Set([...s.seenAchievements, ...ids])] })),
      applySync: (response, syncedAt) =>
        set((s) => ({
          entries: mergeEntries(s.entries, response.entries),
          settings: mergeSettings(s.settings, response.settings) ?? s.settings,
          sync: { cursor: response.cursor, lastSyncedAt: syncedAt },
        })),
      resetSync: () => set({ sync: { cursor: 0, lastSyncedAt: null } }),
    }),
    { name: 'bunny-sip', version: 1, storage },
  ),
)

/** Entries that are not deleted, newest first. */
export const selectActiveEntries = (s: AppState) => s.entries.filter((e) => !e.deletedAt)
