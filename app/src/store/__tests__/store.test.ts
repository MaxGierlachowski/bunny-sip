import { useApp } from '..'

jest.mock('expo-sqlite/kv-store', () => {
  const data = new Map<string, string>()
  return {
    __esModule: true,
    default: {
      getItem: async (k: string) => data.get(k) ?? null,
      setItem: async (k: string, v: string) => void data.set(k, v),
      removeItem: async (k: string) => void data.delete(k),
    },
  }
})

test('logs, edits, deletes and restores a drink', () => {
  const { logDrink, updateEntry, deleteEntry, restoreEntry } = useApp.getState()
  const entry = logDrink({ drink: 'tea', amountMl: 300 })
  expect(entry.id).toMatch(/^[0-9a-f-]{36}$/)
  updateEntry(entry.id, { amountMl: 250 })
  expect(useApp.getState().entries[0].amountMl).toBe(250)
  deleteEntry(entry.id)
  expect(useApp.getState().entries[0].deletedAt).toBeTruthy()
  restoreEntry(entry.id)
  expect(useApp.getState().entries[0].deletedAt).toBeNull()
})

test('applySync merges remote entries and stores the cursor', () => {
  const remote = { id: 'r1', drink: 'water' as const, amountMl: 500, loggedAt: '2026-12-07T10:00:00.000Z', updatedAt: '2026-12-07T10:00:00.000Z', deletedAt: null }
  useApp.getState().applySync({ cursor: 7, entries: [remote], settings: null }, '2026-12-07T10:01:00.000Z')
  const s = useApp.getState()
  expect(s.entries.some((e) => e.id === 'r1')).toBe(true)
  expect(s.sync).toEqual({ cursor: 7, lastSyncedAt: '2026-12-07T10:01:00.000Z' })
})
