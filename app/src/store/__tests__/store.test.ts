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

test('buy spends earned coins once and puts the item on', () => {
  // Six goal days in one week walk the whole trail: 130 coins.
  const { logDrink, buy } = useApp.getState()
  useApp.setState({ settings: { ...useApp.getState().settings, goalMl: 1000, wardrobe: [] } })
  for (let d = 2; d <= 7; d++) logDrink({ drink: 'water', amountMl: 1000, loggedAt: new Date(2026, 10, d, 12) })

  expect(buy('snorkel')).toBe(false)
  expect(buy('party-hat')).toBe(true)
  expect(useApp.getState().settings.outfit).toBe('party-hat')
  expect(buy('party-hat')).toBe(false)
  expect(buy('caramel')).toBe(false)
  expect(useApp.getState().settings.wardrobe).toEqual(['party-hat'])
})

test('a bought companion, weather or scene goes into its own slot', () => {
  const { logDrink, buy } = useApp.getState()
  useApp.setState({ entries: [], settings: { ...useApp.getState().settings, goalMl: 1000, wardrobe: [], outfit: null } })
  // Two perfect weeks: 260 coins.
  for (const d of [2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14]) logDrink({ drink: 'water', amountMl: 1000, loggedAt: new Date(2026, 10, d, 12) })

  expect(buy('butterfly')).toBe(true)
  const { settings } = useApp.getState()
  expect([settings.companion, settings.outfit, settings.wardrobe]).toEqual(['butterfly', null, ['butterfly']])
  expect(buy('night')).toBe(false)
})

test('gifts from friends count for buying, gifts sent count against it', () => {
  const { logDrink, buy, setGifts } = useApp.getState()
  // One perfect week: 130 coins.
  useApp.setState({ entries: [], settings: { ...useApp.getState().settings, goalMl: 1000, wardrobe: [], outfit: null } })
  for (let d = 2; d <= 7; d++) logDrink({ drink: 'water', amountMl: 1000, loggedAt: new Date(2026, 10, d, 12) })

  setGifts({ received: 0, sent: 20 })
  expect(buy('party-hat')).toBe(false)
  setGifts({ received: 200, sent: 20 })
  // 130 + 200 - 20 = 310: the snorkel (280) fits, then 30 are left.
  expect(buy('snorkel')).toBe(true)
  expect(buy('party-hat')).toBe(false)
})

test('applySync keeps the gift totals from the answer and resetSync forgets them', () => {
  const { applySync, resetSync } = useApp.getState()
  applySync({ cursor: 3, entries: [], settings: null, gifts: { received: 25, sent: 10 } }, '2026-12-07T10:00:00.000Z')
  expect(useApp.getState().gifts).toEqual({ received: 25, sent: 10 })
  applySync({ cursor: 4, entries: [], settings: null }, '2026-12-07T10:05:00.000Z')
  expect(useApp.getState().gifts).toEqual({ received: 25, sent: 10 })
  resetSync()
  expect(useApp.getState()).toMatchObject({ gifts: { received: 0, sent: 0 }, sync: { cursor: 0, lastSyncedAt: null } })
})
