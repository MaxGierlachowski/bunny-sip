import '@/lib/polyfills'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  canBuy,
  defaultSettings,
  editEntry,
  mergeEntries,
  mergeSettings,
  newEntry,
  restoreEntry,
  rewards,
  shopItem,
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
  /** Reminders whose "Log 250 ml" action was already logged (newest last), so a response is never logged twice. */
  handledReminders: string[]

  logDrink: (input: { drink: DrinkId; amountMl: number; loggedAt?: Date | string }) => DrinkEntry
  updateEntry: (id: string, patch: EntryPatch) => void
  deleteEntry: (id: string) => void
  restoreEntry: (id: string) => void
  updateSettings: (patch: Partial<Omit<Settings, 'updatedAt'>>) => void
  completeOnboarding: () => void
  /** Buys a shop item with coins and puts it on; false when it is owned already or too expensive. */
  buy: (id: string) => boolean
  markCelebrated: (dayKey: string) => void
  markAchievementsSeen: (ids: string[]) => void
  /**
   * Merges a sync answer. `firstSync` (the first answer after sign in or sign up): the account's settings replace this
   * device's, so a fresh device never overwrites them; an account without settings gets this device's on the next sync.
   */
  applySync: (response: SyncResponse, syncedAt: string, firstSync?: boolean) => void
  /** Records a handled reminder action; returns false when it was handled before. */
  markReminderHandled: (notificationId: string) => boolean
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
      handledReminders: [],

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
      buy: (id) => {
        const { entries, settings } = useApp.getState()
        const item = shopItem(id)
        if (!item || !canBuy(id, settings, rewards(entries, settings).balance)) return false
        // Buying puts the item on right away, in its own slot (outfit, fur, companion, weather or scene).
        const wear = { [item.kind]: id }
        set((s) => ({ settings: { ...s.settings, ...wear, wardrobe: [...(s.settings.wardrobe ?? []), id], updatedAt: now().toISOString() } }))
        return true
      },
      markCelebrated: (dayKey) => set({ celebratedDay: dayKey }),
      markAchievementsSeen: (ids) => set((s) => ({ seenAchievements: [...new Set([...s.seenAchievements, ...ids])] })),
      applySync: (response, syncedAt, firstSync = false) =>
        set((s) => ({
          entries: mergeEntries(s.entries, response.entries),
          // A fresh updatedAt (after syncedAt) makes the next sync push this device's settings.
          settings: firstSync
            ? (response.settings ?? { ...s.settings, updatedAt: now().toISOString() })
            : (mergeSettings(s.settings, response.settings) ?? s.settings),
          sync: { cursor: response.cursor, lastSyncedAt: syncedAt },
        })),
      markReminderHandled: (notificationId) => {
        if (useApp.getState().handledReminders.includes(notificationId)) return false
        set((s) => ({ handledReminders: [...s.handledReminders.slice(-19), notificationId] }))
        return true
      },
      resetSync: () => set({ sync: { cursor: 0, lastSyncedAt: null } }),
    }),
    { name: 'bunny-sip', version: 1, storage },
  ),
)

/** Entries that are not deleted, newest first. */
export const selectActiveEntries = (s: AppState) => s.entries.filter((e) => !e.deletedAt)

/** Resolves once the persisted store is loaded. Code that runs without the UI (a background task) waits for it before writing. */
export function whenHydrated(): Promise<void> {
  if (useApp.persist.hasHydrated()) return Promise.resolve()
  return new Promise((resolve) => {
    const off = useApp.persist.onFinishHydration(() => {
      off()
      resolve()
    })
  })
}
