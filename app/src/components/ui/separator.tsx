import { StyleSheet, View } from 'react-native'
import { cn } from '@/lib/utils'

/** Hairline divider. Decorative, hidden from screen readers. */
export function Separator({ vertical, className }: { vertical?: boolean; className?: string }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      className={cn('bg-border', vertical ? 'h-full self-stretch' : 'w-full', className)}
      style={vertical ? { width: StyleSheet.hairlineWidth * 2 } : { height: StyleSheet.hairlineWidth * 2 }}
    />
  )
}
