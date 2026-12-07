import type { LucideIcon, LucideProps } from 'lucide-react-native'
import { useThemeColors, type ColorName } from '@/theme/colors'

type Props = Omit<LucideProps, 'color'> & {
  as: LucideIcon
  /** A theme colour name ('primary', 'mutedForeground', ...) or any colour string. Default 'foreground'. */
  color?: ColorName | (string & {})
}

/** Lucide icon in a theme colour. Decorative by default (hidden from screen readers). */
export function Icon({ as: Component, color = 'foreground', size = 22, strokeWidth = 2.25, ...props }: Props) {
  const colors = useThemeColors()
  const value = color in colors ? colors[color as ColorName] : color
  return (
    <Component
      color={value}
      size={size}
      strokeWidth={strokeWidth}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      {...props}
    />
  )
}
