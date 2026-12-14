import { ACHIEVEMENTS, EPIC_OUTFITS, OUTFIT_IDS, SHOP, type Achievement, type OutfitId, type Rewards, type Settings } from '@shared/index.ts'
import { lang, t } from '@/lib/lang'

const NAMES: Record<string, [de: string, en: string]> = {
  scarf: ['Schal', 'Scarf'],
  bow: ['Schleife', 'Bow'],
  sunhat: ['Sonnenhut', 'Sun hat'],
  headphones: ['Kopfhörer', 'Headphones'],
  flower: ['Blume', 'Flower'],
  crown: ['Krone', 'Crown'],
  glasses: ['Brille', 'Glasses'],
  cape: ['Umhang', 'Cape'],
  bandana: ['Halstuch', 'Bandana'],
  beret: ['Baskenmütze', 'Beret'],
  'party-hat': ['Partyhut', 'Party hat'],
  sunglasses: ['Sonnenbrille', 'Sunglasses'],
  'rain-hat': ['Regenhut', 'Rain hat'],
  'flower-crown': ['Blumenkranz', 'Flower crown'],
  snorkel: ['Taucherbrille', 'Snorkel'],
  'santa-hat': ['Weihnachtsmütze', 'Santa hat'],
  antlers: ['Rentiergeweih', 'Antlers'],
  unicorn: ['Einhorn Horn', 'Unicorn horn'],
  wizard: ['Zauberhut', 'Wizard hat'],
  astronaut: ['Astronautenhelm', 'Space helmet'],
  wings: ['Feenflügel', 'Fairy wings'],
  snow: ['Schneeweiß', 'Snow'],
  caramel: ['Karamell', 'Caramel'],
  cloud: ['Wolkengrau', 'Cloud'],
  cocoa: ['Kakao', 'Cocoa'],
  butterfly: ['Schmetterling', 'Butterfly'],
  chick: ['Küken', 'Chick'],
  bee: ['Hummel', 'Bumblebee'],
  bird: ['Blaumeise', 'Bluebird'],
  sunny: ['Sonnenschein', 'Sunshine'],
  blossoms: ['Blütenregen', 'Blossoms'],
  rain: ['Regenschauer', 'Rain shower'],
  snowfall: ['Schneefall', 'Snowfall'],
  meadow: ['Blumenwiese', 'Meadow'],
  beach: ['Strand', 'Beach'],
  forest: ['Zauberwald', 'Enchanted forest'],
  winter: ['Winterland', 'Winterland'],
  night: ['Sternennacht', 'Starry night'],
  christmas: ['Heiligabend', 'Christmas Eve'],
}

/** Free from the start: the white fur and the meadow. */
const FREE = ['snow', 'meadow']

/** Every outfit in wardrobe order: milestone outfits, shop outfits, then the epics. */
export const ALL_OUTFITS: string[] = [...OUTFIT_IDS, ...SHOP.filter((i) => i.kind === 'outfit').map((i) => i.id), ...EPIC_OUTFITS]

/** How an item can be had: owned, or what it takes to get it. */
export type ItemStatus =
  | { kind: 'owned' }
  | { kind: 'milestone'; achievement: Achievement }
  | { kind: 'shop'; price: number }
  | { kind: 'epic' }

export function itemStatus(id: string, settings: Settings, wallet: Rewards, milestoneOutfits: OutfitId[]): ItemStatus {
  if (FREE.includes(id) || (settings.wardrobe ?? []).includes(id) || (wallet.epics as string[]).includes(id) || (milestoneOutfits as string[]).includes(id)) return { kind: 'owned' }
  const achievement = ACHIEVEMENTS.find((a) => a.outfit === id)
  if (achievement) return { kind: 'milestone', achievement }
  const item = SHOP.find((i) => i.id === id)
  return item ? { kind: 'shop', price: item.price } : { kind: 'epic' }
}

export function outfitName(id: string | null | undefined): string {
  const name = id ? NAMES[id as OutfitId] : undefined
  return name ? t(...name) : t('Ohne', 'None')
}

/** The achievement that unlocks an outfit. */
export function achievementForOutfit(id: OutfitId): Achievement | undefined {
  return ACHIEVEMENTS.find((a) => a.outfit === id)
}

export const achievementTitle = (a: Achievement) => a.title[lang]
export const achievementDescription = (a: Achievement) => a.description[lang]

/** Short unlock rule for a locked tile: "7 Tage Serie", "10× Ziel", "5 Getränke". */
export function requirementLabel(a: Achievement): string {
  switch (a.kind) {
    case 'streak':
      return t(`${a.target}-Tage-Serie`, `${a.target} day streak`)
    case 'goals':
      return t(`${a.target}× Ziel erreicht`, `${a.target}× goal reached`)
    case 'variety':
      return t(`${a.target} Getränke probieren`, `Try ${a.target} drinks`)
    default:
      return t('Erster Schluck', 'First sip')
  }
}
