import { ChevronRight, type LucideIcon } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'
import type { ColorName } from '@/theme/colors'
import { Icon } from './icon'
import { Switch } from './switch'
import { Text } from './text'

type Props = {
  title: string
  subtitle?: string
  /** Leading icon, drawn in a soft rounded tile. */
  icon?: LucideIcon
  /** Icon colour token. Default 'foreground'. */
  iconColor?: ColorName
  /** Right side: a Switch, a value Text, a Button... A chevron is shown for pressable rows without one. */
  trailing?: ReactNode
  onPress?: () => void
  onLongPress?: () => void
  /** Makes the whole row a switch (the row is the touch target, the switch only shows the state). */
  toggle?: { value: boolean; onValueChange: (value: boolean) => void; disabled?: boolean }
  /** Overrides the spoken label (default: title and subtitle). */
  accessibilityLabel?: string
  className?: string
}

/**
 * Settings / timeline row, at least 56 dp tall. Full-width rows highlight their background when pressed
 * instead of scaling. Text wraps at large font sizes.
 */
export function ListRow({ title, subtitle, icon, iconColor = 'foreground', trailing, toggle, onPress, onLongPress, accessibilityLabel, className }: Props) {
  const content = (
    <>
      {icon && (
        <View className="size-10 items-center justify-center rounded-chip bg-secondary">
          <Icon as={icon} color={iconColor} size={22} />
        </View>
      )}
      <View className="flex-1 gap-0.5">
        <Text variant="body" className="font-sans-semibold">
          {title}
        </Text>
        {subtitle && <Text variant="caption">{subtitle}</Text>}
      </View>
      {trailing ?? (onPress && <Icon as={ChevronRight} color="mutedForeground" size={20} />)}
    </>
  )
  const base = 'min-h-14 flex-row items-center gap-3 px-4 py-2.5'
  const label = accessibilityLabel ?? [title, subtitle].filter(Boolean).join(', ')

  if (toggle) {
    return (
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel={label}
        aria-checked={toggle.value}
        disabled={toggle.disabled}
        onPress={() => {
          haptic.select()
          toggle.onValueChange(!toggle.value)
        }}
        className={cn(base, 'active:bg-muted', toggle.disabled && 'opacity-50', className)}
      >
        {content}
        <View pointerEvents="none" aria-hidden>
          <Switch value={toggle.value} disabled={toggle.disabled} />
        </View>
      </Pressable>
    )
  }

  if (!onPress && !onLongPress) {
    return (
      <View accessible={!trailing} accessibilityLabel={label} className={cn(base, className)}>
        {content}
      </View>
    )
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptic.tap()
        onPress?.()
      }}
      onLongPress={onLongPress}
      className={cn(base, 'active:bg-muted', className)}
    >
      {content}
    </Pressable>
  )
}
