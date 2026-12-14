/**
 * Real money products, mystery box odds and the box roll. The server rolls every box (POST /api/shop/box)
 * with rollBox, so phone and server agree on the rules and the odds shown next to the buy button.
 */
import { challengeReward } from './challenges.ts'
import { EPIC_OUTFITS, LEGENDARY_OUTFITS, SHOP } from './rewards.ts'
import type { Rarity, Settings, StoreState } from './types.ts'

/** Store product ids, the same in App Store Connect, Google Play and RevenueCat. */
export const PRODUCTS = {
  coins_250: { kind: 'coins', amount: 250 },
  coins_700: { kind: 'coins', amount: 700 },
  coins_1600: { kind: 'coins', amount: 1600 },
  box_1: { kind: 'boxes', amount: 1 },
  box_2: { kind: 'boxes', amount: 2 },
  box_5: { kind: 'boxes', amount: 5 },
} as const
export type ProductId = keyof typeof PRODUCTS
export const PLUS_ENTITLEMENT = 'plus'
/** Coins every subscriber gets once per calendar month. */
export const PLUS_MONTHLY_COINS = 150
/** Extra share of coins on coin packs bought with Plus active. */
export const PLUS_COIN_BONUS = 0.2

export const ODDS: Record<'free' | 'plus', Record<Rarity, number>> = {
  free: { normal: 0.75, epic: 0.25, legendary: 0 },
  plus: { normal: 0.65, epic: 0.28, legendary: 0.07 },
}
/** Paid out instead of an item when every item of the rolled rarity is owned. */
export const BOX_COINS: Record<Rarity, number> = { normal: 100, epic: 250, legendary: 500 }

/** Items a box can unlock: the normal shop (not seasonal, not Plus), the epics and the legendaries. */
export const BOX_POOL: Record<Rarity, readonly string[]> = {
  normal: SHOP.filter((item) => !item.plus && !item.season).map((item) => item.id),
  epic: EPIC_OUTFITS,
  legendary: LEGENDARY_OUTFITS,
}

/** Coins for a coin pack, with the Plus bonus. */
export const packCoins = (amount: number, plus: boolean) => (plus ? Math.round(amount * (1 + PLUS_COIN_BONUS)) : amount)

/** Paid mystery boxes are gambling in Belgium; the shop hides them there. */
export const paidBoxesAllowed = (region: string | null | undefined) => region?.toUpperCase() !== 'BE'

/** Rolls one box: a rarity by the odds, then an item of it the user does not own yet, or coins when there is none. */
export function rollBox(owned: Iterable<string>, plus: boolean, random: () => number = Math.random): { item: string | null; rarity: Rarity; coins: number } {
  const odds = ODDS[plus ? 'plus' : 'free']
  let roll = random()
  const rarity = (['normal', 'epic', 'legendary'] as const).find((r) => (roll -= odds[r]) < 0) ?? 'normal'
  const have = new Set(owned)
  const left = BOX_POOL[rarity].filter((id) => !have.has(id))
  if (!left.length) return { item: null, rarity, coins: BOX_COINS[rarity] }
  return { item: left[Math.floor(random() * left.length)], rarity, coins: 0 }
}

/** Every box the user has earned or bought, as source ids. */
export function boxSources(settings: Pick<Settings, 'bonus' | 'challenges'>, store: Pick<StoreState, 'boxesBought'> | null): string[] {
  const bought = Array.from({ length: store?.boxesBought ?? 0 }, (_, i) => `bought:${i + 1}`)
  const bonus = Object.entries(settings.bonus ?? {})
    .filter(([, walked]) => walked >= 1)
    .map(([week]) => `bonus:${week}`)
  const challenges = (settings.challenges ?? []).filter((key) => challengeReward(key)?.kind === 'box').map((key) => `challenge:${key}`)
  return [...bought, ...bonus, ...challenges]
}

/** Boxes waiting to be opened. */
export function closedBoxes(settings: Pick<Settings, 'bonus' | 'challenges'>, store: StoreState | null): string[] {
  const opened = new Set(store?.opened ?? [])
  return boxSources(settings, store).filter((source) => !opened.has(source))
}
