import { PATH_DAYS, todayShare, type Friend, type FriendStatus, type PublicProfile } from '@shared/index.ts'

export type CompareMode = 'day' | 'week'

export type Ranked = Pick<PublicProfile, 'id' | 'name' | 'fur' | 'outfit' | 'buddy'> & { me: boolean; status: FriendStatus | null; share: number }

/** Millilitres drunk on `todayKey`; a status from another day counts as nothing yet. */
export const todayMl = (status: FriendStatus | null, todayKey: string) => (status?.dayKey === todayKey ? status.todayMl : 0)

/** Daily goals walked in the week starting `weekKey`, 0..PATH_DAYS. */
export const weekWalked = (status: FriendStatus | null, weekKey: string) => (status?.weekKey === weekKey ? status.weekWalked : 0)

export function shareOf(status: FriendStatus | null, mode: CompareMode, me: FriendStatus) {
  return mode === 'day' ? todayShare(status, me.dayKey) : Math.min(1, weekWalked(status, me.weekKey) / PATH_DAYS)
}

/** The user and their friends, furthest first; on a tie the user comes first, then by name. */
export function rank(me: Omit<Ranked, 'me' | 'share' | 'status'> & { status: FriendStatus }, friends: Friend[], mode: CompareMode): Ranked[] {
  const rows = [{ ...me, me: true }, ...friends.map(({ id, name, fur, outfit, buddy, status }) => ({ id, name, fur, outfit, buddy, status, me: false }))]
  return rows
    .map((row) => ({ ...row, share: shareOf(row.status, mode, me.status) }))
    .sort((a, b) => b.share - a.share || Number(b.me) - Number(a.me) || a.name.localeCompare(b.name))
}

/** "Mia" from "Mia Hoppel". */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name
