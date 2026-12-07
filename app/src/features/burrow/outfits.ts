import { ACHIEVEMENTS, type Achievement, type OutfitId } from '@shared/index.ts'
import { lang, t } from '@/lib/lang'

const NAMES: Record<OutfitId, [de: string, en: string]> = {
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
      return t(`${a.target} Tage Serie`, `${a.target} day streak`)
    case 'goals':
      return t(`${a.target}× Ziel erreicht`, `${a.target}× goal reached`)
    case 'variety':
      return t(`${a.target} Getränke probieren`, `Try ${a.target} drinks`)
    default:
      return t('Erster Schluck', 'First sip')
  }
}
