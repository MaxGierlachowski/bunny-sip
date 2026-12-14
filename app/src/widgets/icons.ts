import type { LucideIconData } from 'lucide-react-native'
import { __iconData as cherry } from 'lucide-react-native/icons/cherry'
import { __iconData as citrus } from 'lucide-react-native/icons/citrus'
import { __iconData as coffee } from 'lucide-react-native/icons/coffee'
import { __iconData as cupSoda } from 'lucide-react-native/icons/cup-soda'
import { __iconData as droplet } from 'lucide-react-native/icons/droplet'
import { __iconData as glassWater } from 'lucide-react-native/icons/glass-water'
import { __iconData as leaf } from 'lucide-react-native/icons/leaf'
import { __iconData as milk } from 'lucide-react-native/icons/milk'
import { __iconData as soup } from 'lucide-react-native/icons/soup'
import { __iconData as sparkles } from 'lucide-react-native/icons/sparkles'
import { __iconData as zap } from 'lucide-react-native/icons/zap'

/** The app's Lucide icons by name (the drink catalog stores names), as SVG strings for SvgWidget. */
const ICONS: Record<string, LucideIconData> = {
  'glass-water': glassWater,
  sparkles,
  leaf,
  coffee,
  milk,
  citrus,
  'cup-soda': cupSoda,
  cherry,
  soup,
  zap,
  droplet,
}

export function iconSvg(name: string, color: string): string {
  const shapes = (ICONS[name] ?? droplet).node.map(([tag, attrs]) => {
    const list = Object.entries(attrs).filter(([key]) => key !== 'key')
    return `<${tag} ${list.map(([key, value]) => `${key}="${value}"`).join(' ')}/>`
  })
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.25" ` +
    `stroke-linecap="round" stroke-linejoin="round">${shapes.join('')}</svg>`
  )
}
