/** Drink catalog. Hydration factors follow the Beverage Hydration Index (Maughan 2016), see PLAN 4.1. */
import { DRINK_IDS } from './types.ts'
import type { DrinkEntry, DrinkId, Lang } from './types.ts'

export type Drink = {
  id: DrinkId
  /** Effective water per ml drunk. */
  factor: number
  defaultMl: number
  /** Liquid colour for the glass. */
  color: string
  /** Lucide icon name. */
  icon: string
  label: Record<Lang, string>
}

export const DRINKS: Record<DrinkId, Drink> = {
  water: { id: 'water', factor: 1, defaultMl: 250, color: '#7EC8F2', icon: 'glass-water', label: { de: 'Wasser', en: 'Water' } },
  sparkling: { id: 'sparkling', factor: 1, defaultMl: 250, color: '#A8DDF5', icon: 'sparkles', label: { de: 'Sprudel', en: 'Sparkling water' } },
  tea: { id: 'tea', factor: 1, defaultMl: 300, color: '#C9A15B', icon: 'leaf', label: { de: 'Tee', en: 'Tea' } },
  coffee: { id: 'coffee', factor: 1, defaultMl: 200, color: '#8B5E3C', icon: 'coffee', label: { de: 'Kaffee', en: 'Coffee' } },
  milk: { id: 'milk', factor: 1.2, defaultMl: 250, color: '#F3EEE4', icon: 'milk', label: { de: 'Milch', en: 'Milk' } },
  juice: { id: 'juice', factor: 1, defaultMl: 200, color: '#FFB347', icon: 'citrus', label: { de: 'Saft', en: 'Juice' } },
  soda: { id: 'soda', factor: 1, defaultMl: 330, color: '#C1554A', icon: 'cup-soda', label: { de: 'Limo', en: 'Soda' } },
  smoothie: { id: 'smoothie', factor: 0.9, defaultMl: 300, color: '#E58BB0', icon: 'cherry', label: { de: 'Smoothie', en: 'Smoothie' } },
  soup: { id: 'soup', factor: 0.9, defaultMl: 250, color: '#E3A857', icon: 'soup', label: { de: 'Suppe', en: 'Soup' } },
  sports: { id: 'sports', factor: 1.1, defaultMl: 500, color: '#7BD389', icon: 'zap', label: { de: 'Sportgetränk', en: 'Sports drink' } },
  other: { id: 'other', factor: 1, defaultMl: 250, color: '#9FB8D9', icon: 'droplet', label: { de: 'Anderes', en: 'Other' } },
}

/** All drinks in display order. */
export const DRINK_LIST: Drink[] = DRINK_IDS.map((id) => DRINKS[id])

/** Catalog entry of a drink, unknown ids (from a newer app version) fall back to "other". */
export function drinkInfo(id: string): Drink {
  return DRINKS[id as DrinkId] ?? DRINKS.other
}

/** Translated drink name. */
export function drinkLabel(id: string, lang: Lang): string {
  return drinkInfo(id).label[lang]
}

/** Effective water of one entry in whole ml: a glass of milk counts more than its volume. */
export function effectiveMl(entry: Pick<DrinkEntry, 'drink' | 'amountMl'>): number {
  return Math.round(entry.amountMl * drinkInfo(entry.drink).factor)
}
