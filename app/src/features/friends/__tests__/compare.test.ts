import type { Friend, FriendStatus } from '@shared/index.ts'
import { firstName, rank, todayMl, weekWalked } from '../compare'

const status = (patch: Partial<FriendStatus>): FriendStatus => ({
  dayKey: '2026-12-07',
  todayMl: 0,
  goalMl: 2000,
  weekKey: '2026-12-07',
  weekWalked: 0,
  streakDays: 0,
  coins: 0,
  updatedAt: '2026-12-07T10:00:00.000Z',
  ...patch,
})
const friend = (id: string, name: string, s: FriendStatus | null): Friend => ({ id, name, bunnyName: 'Hops', fur: null, outfit: null, buddy: null, status: s, balance: 0 })
const me = { id: 'me', name: 'You', fur: null, outfit: null, buddy: null, status: status({ todayMl: 1000, weekWalked: 2 }) }

test('today ranks by share of each own goal; old days and missing statuses count as nothing', () => {
  const friends = [
    friend('a', 'Ava', status({ todayMl: 900, goalMl: 1000 })),
    friend('b', 'Ben', status({ dayKey: '2026-12-06', todayMl: 3000 })),
    friend('c', 'Cleo', null),
    friend('d', 'Dot', status({ todayMl: 3000, goalMl: 2000 })),
  ]
  const rows = rank(me, friends, 'day')
  expect(rows.map((r) => [r.name, r.share])).toEqual([
    ['Dot', 1],
    ['Ava', 0.9],
    ['You', 0.5],
    ['Ben', 0],
    ['Cleo', 0],
  ])
  expect(rows.find((r) => r.me)?.id).toBe('me')
})

test('the week ranks by goals walked this week; a tie puts the user first', () => {
  const friends = [friend('a', 'Ava', status({ weekWalked: 2 })), friend('b', 'Ben', status({ weekKey: '2026-11-30', weekWalked: 6 })), friend('c', 'Cleo', status({ weekWalked: 6 }))]
  expect(rank(me, friends, 'week').map((r) => [r.name, r.share])).toEqual([
    ['Cleo', 1],
    ['You', 2 / 6],
    ['Ava', 2 / 6],
    ['Ben', 0],
  ])
})

test('numbers only count for the current day and week', () => {
  const s = status({ todayMl: 700, weekWalked: 3 })
  expect([todayMl(s, '2026-12-07'), todayMl(s, '2026-12-08'), todayMl(null, '2026-12-07')]).toEqual([700, 0, 0])
  expect([weekWalked(s, '2026-12-07'), weekWalked(s, '2026-12-14')]).toEqual([3, 0])
  expect(firstName('  Mia Hoppel ')).toBe('Mia')
})
