import { Cherry, Citrus, Coffee, CupSoda, Droplet, GlassWater, Leaf, Milk, Soup, Sparkles, Zap, type LucideIcon } from 'lucide-react-native'
import { drinkInfo } from '@shared/index.ts'

const ICONS: Record<string, LucideIcon> = {
  'glass-water': GlassWater,
  sparkles: Sparkles,
  leaf: Leaf,
  coffee: Coffee,
  milk: Milk,
  citrus: Citrus,
  'cup-soda': CupSoda,
  cherry: Cherry,
  soup: Soup,
  zap: Zap,
  droplet: Droplet,
}

/** Lucide icon of a drink (the catalog stores icon names). */
export function drinkIcon(drink: string): LucideIcon {
  return ICONS[drinkInfo(drink).icon] ?? Droplet
}

/** Soft tile background in the drink's colour (hex with alpha). */
export function drinkTint(drink: string, alpha = '40'): string {
  return `${drinkInfo(drink).color}${alpha}`
}
