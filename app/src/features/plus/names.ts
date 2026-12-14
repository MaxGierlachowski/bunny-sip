import { outfitName } from '@/features/burrow/outfits'
import { t } from '@/lib/lang'

/** Names of the Plus items that the wardrobe does not name yet (legendary, Christmas, buddies, emotes). */
const NAMES: Record<string, [de: string, en: string]> = {
  'star-crown': ['Sternenkrone', 'Star crown'],
  dragon: ['Drachenkostüm', 'Dragon costume'],
  'rainbow-wings': ['Regenbogenflügel', 'Rainbow wings'],
  'moon-cape': ['Mondumhang', 'Moon cape'],
  'santa-hat': ['Weihnachtsmütze', 'Santa hat'],
  antlers: ['Rentiergeweih', 'Reindeer antlers'],
  cat: ['Katze', 'Cat'],
  llama: ['Lama', 'Llama'],
  shiba: ['Shiba', 'Shiba'],
  wink: ['Zwinkern', 'Wink'],
  love: ['Küsschen', 'Kiss'],
  wave: ['Winken', 'Wave'],
}

export const itemName = (id: string) => (NAMES[id] ? t(...NAMES[id]) : outfitName(id))
