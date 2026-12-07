/** Client side entry changes and merge rules: last write wins by updatedAt, deletions stay as tombstones. */
import type { DrinkEntry, DrinkId, Settings } from './types.ts'

/** Returns `length` random bytes. */
export type RandomSource = (length: number) => Uint8Array

const cryptoRandom: RandomSource = (length) => globalThis.crypto.getRandomValues(new Uint8Array(length))

/** UUID v7: 48 bit unix ms timestamp, then random bits. Sorts by creation time. */
export function uuidv7(ms: number = Date.now(), random: RandomSource = cryptoRandom): string {
  const bytes = random(16)
  let t = ms
  for (let i = 5; i >= 0; i--) {
    bytes[i] = t % 256
    t = Math.floor(t / 256)
  }
  bytes[6] = 0x70 | (bytes[6] & 0x0f)
  bytes[8] = 0x80 | (bytes[8] & 0x3f)
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** A new entry logged now, or backfilled to loggedAt. */
export function newEntry(
  input: { drink: DrinkId; amountMl: number; loggedAt?: Date | string },
  now: Date,
  random?: RandomSource,
): DrinkEntry {
  return {
    id: uuidv7(now.getTime(), random),
    drink: input.drink,
    amountMl: Math.round(input.amountMl),
    loggedAt: new Date(input.loggedAt ?? now).toISOString(),
    updatedAt: now.toISOString(),
    deletedAt: null,
  }
}

export type EntryPatch = Partial<{ drink: DrinkId; amountMl: number; loggedAt: Date | string }>

/** Changed copy of an entry. */
export function editEntry(entry: DrinkEntry, patch: EntryPatch, now: Date): DrinkEntry {
  return {
    ...entry,
    drink: patch.drink ?? entry.drink,
    amountMl: patch.amountMl === undefined ? entry.amountMl : Math.round(patch.amountMl),
    loggedAt: patch.loggedAt === undefined ? entry.loggedAt : new Date(patch.loggedAt).toISOString(),
    updatedAt: now.toISOString(),
  }
}

/** Tombstone of an entry, so the deletion syncs. */
export function softDelete(entry: DrinkEntry, now: Date): DrinkEntry {
  return { ...entry, deletedAt: now.toISOString(), updatedAt: now.toISOString() }
}

/** Undoes a soft delete. */
export function restoreEntry(entry: DrinkEntry, now: Date): DrinkEntry {
  return { ...entry, deletedAt: null, updatedAt: now.toISOString() }
}

/** True when b was written after a (ISO timestamps compared as instants). */
function isNewer(b: { updatedAt: string }, a: { updatedAt: string }): boolean {
  return Date.parse(b.updatedAt) > Date.parse(a.updatedAt)
}

/** Union of both lists by id; the later updatedAt wins, ties keep remote. Tombstones are kept. Sorted by loggedAt. */
export function mergeEntries(local: DrinkEntry[], remote: DrinkEntry[]): DrinkEntry[] {
  const byId = new Map(local.map((e) => [e.id, e]))
  for (const r of remote) {
    const l = byId.get(r.id)
    if (!l || !isNewer(l, r)) byId.set(r.id, r)
  }
  return [...byId.values()].sort((a, b) => Date.parse(a.loggedAt) - Date.parse(b.loggedAt) || a.id.localeCompare(b.id))
}

/** Entries changed after the given ISO time (all of them for null), tombstones included. */
export function changedSince(entries: DrinkEntry[], since: string | null): DrinkEntry[] {
  if (!since) return [...entries]
  return entries.filter((e) => isNewer(e, { updatedAt: since }))
}

/** Settings sync as a whole: the later updatedAt wins, ties keep remote, a missing side loses. */
export function mergeSettings(local: Settings | null, remote: Settings | null): Settings | null {
  if (!local || !remote) return remote ?? local
  return isNewer(local, remote) ? local : remote
}
