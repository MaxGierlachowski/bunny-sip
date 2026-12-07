/**
 * The weekly path and its coins. Every week the bunny walks a trail as long as six daily goals; each day adds
 * at most one daily goal, so a missed day can be made up but the week cannot be done in two days.
 * Coins are never stored: they are derived from the history, so phone and watch always agree.
 * Purchases live in Settings.wardrobe and sync with the settings. Gifts between friends are kept by the server.
 */
import type { DrinkEntry, GiftTotals, Settings } from './types.ts'
import { addDays, weekday } from './day.ts'
import { totalsByDay } from './stats.ts'

/** Path length in daily goals. */
export const PATH_DAYS = 6

export type StationKind = 'coins' | 'fact' | 'chest'
/** A point on the path, `at` in daily goals from the start. */
export type Station = { at: number; kind: StationKind; coins: number }

const coinStations: Station[] = Array.from({ length: 11 }, (_, i) => ({ at: (i + 1) / 2, kind: 'coins' as const, coins: i % 2 ? 10 : 5 }))
const factStations: Station[] = [0.75, 2.25, 3.75, 5.25].map((at) => ({ at, kind: 'fact' as const, coins: 0 }))

/** Coin piles every half goal, fun facts in between and the chest at the end. */
export const STATIONS: Station[] = [...coinStations, ...factStations, { at: PATH_DAYS, kind: 'chest' as const, coins: 50 }].sort((a, b) => a.at - b.at)

/** Epic outfits, one per completed week, in this order. */
export const EPIC_OUTFITS = ['unicorn', 'wizard', 'astronaut', 'wings'] as const
export type EpicOutfit = (typeof EPIC_OUTFITS)[number]

export const FUR_IDS = ['snow', 'caramel', 'cloud', 'cocoa'] as const
export type FurId = (typeof FUR_IDS)[number]

export const COMPANION_IDS = ['butterfly', 'chick', 'bee', 'bird'] as const
export const WEATHER_IDS = ['sunny', 'blossoms', 'rain', 'snowfall'] as const
/** Backdrops of the Today screen; the meadow is free. */
export const SCENE_IDS = ['meadow', 'beach', 'forest', 'winter', 'night'] as const

export type PerkKind = 'outfit' | 'fur' | 'companion' | 'weather' | 'scene'
export type ShopItem = { id: string; kind: PerkKind; price: number }

/**
 * Priced so the whole catalogue takes about a year of perfect weeks (130 coins each) and
 * at least half a year for a good part of it.
 */
export const SHOP: ShopItem[] = [
  { id: 'party-hat', kind: 'outfit', price: 120 },
  { id: 'sunglasses', kind: 'outfit', price: 160 },
  { id: 'rain-hat', kind: 'outfit', price: 200 },
  { id: 'flower-crown', kind: 'outfit', price: 240 },
  { id: 'snorkel', kind: 'outfit', price: 280 },
  { id: 'caramel', kind: 'fur', price: 300 },
  { id: 'cloud', kind: 'fur', price: 300 },
  { id: 'cocoa', kind: 'fur', price: 400 },
  { id: 'butterfly', kind: 'companion', price: 250 },
  { id: 'chick', kind: 'companion', price: 300 },
  { id: 'bee', kind: 'companion', price: 400 },
  { id: 'bird', kind: 'companion', price: 500 },
  { id: 'sunny', kind: 'weather', price: 250 },
  { id: 'blossoms', kind: 'weather', price: 300 },
  { id: 'rain', kind: 'weather', price: 300 },
  { id: 'snowfall', kind: 'weather', price: 400 },
  { id: 'beach', kind: 'scene', price: 300 },
  { id: 'forest', kind: 'scene', price: 350 },
  { id: 'winter', kind: 'scene', price: 400 },
  { id: 'night', kind: 'scene', price: 500 },
]

export const shopItem = (id: string) => SHOP.find((item) => item.id === id)

export type WeekPath = {
  /** Monday of the week. */
  weekKey: string
  /** Distance walked in daily goals, 0..PATH_DAYS. */
  walked: number
  /** Share of the path, 0..1. */
  progress: number
  /** Effective ml drunk this week. */
  weekMl: number
  coins: number
  complete: boolean
  /** Days left in the week, today included. */
  daysLeft: number
}

export type Rewards = {
  earned: number
  spent: number
  /** Coins to spend, never below zero (a higher goal can lower past earnings). */
  balance: number
  completedWeeks: number
  /** Epic outfits won so far. */
  epics: EpicOutfit[]
}

/** Coins for a walked distance. */
export function coinsFor(walked: number): number {
  return STATIONS.filter((s) => s.at <= walked).reduce((sum, s) => sum + s.coins, 0)
}

/** The path of the week containing `todayKey`. */
export function weekPath(entries: DrinkEntry[], settings: Settings, todayKey: string): WeekPath {
  const totals = totalsByDay(entries, settings.dayStart)
  const weekKey = addDays(todayKey, -weekday(todayKey))
  const days = Array.from({ length: 7 }, (_, i) => totals.get(addDays(weekKey, i)) ?? 0)
  const walked = walkedDays(days, settings.goalMl)
  return {
    weekKey,
    walked,
    progress: walked / PATH_DAYS,
    weekMl: days.reduce((sum, ml) => sum + ml, 0),
    coins: coinsFor(walked),
    complete: walked >= PATH_DAYS,
    daysLeft: 7 - weekday(todayKey),
  }
}

/** Coins earned over the whole history, coins spent on the wardrobe, gifts from and to friends, and the epic outfits won. */
export function rewards(entries: DrinkEntry[], settings: Settings, gifts: GiftTotals = { received: 0, sent: 0 }): Rewards {
  const weeks = new Map<string, number[]>()
  for (const [key, ml] of totalsByDay(entries, settings.dayStart)) {
    const monday = addDays(key, -weekday(key))
    weeks.set(monday, [...(weeks.get(monday) ?? []), ml])
  }
  let earned = 0
  let completedWeeks = 0
  for (const days of weeks.values()) {
    const walked = walkedDays(days, settings.goalMl)
    earned += coinsFor(walked)
    if (walked >= PATH_DAYS) completedWeeks++
  }
  const spent = (settings.wardrobe ?? []).reduce((sum, id) => sum + (shopItem(id)?.price ?? 0), 0)
  const balance = Math.max(0, earned - spent + gifts.received - gifts.sent)
  return { earned, spent, balance, completedWeeks, epics: EPIC_OUTFITS.slice(0, completedWeeks) }
}

/** Whether an item can be bought now: not owned yet and affordable. */
export function canBuy(id: string, settings: Settings, balance: number): boolean {
  const item = shopItem(id)
  return !!item && !(settings.wardrobe ?? []).includes(id) && balance >= item.price
}

function walkedDays(dayTotals: number[], goalMl: number): number {
  if (goalMl <= 0) return 0
  const walked = dayTotals.reduce((sum, ml) => sum + Math.min(ml, goalMl) / goalMl, 0)
  // Rounded so float noise never stops the bunny just short of a station.
  return Math.min(PATH_DAYS, Math.round(walked * 1e6) / 1e6)
}
