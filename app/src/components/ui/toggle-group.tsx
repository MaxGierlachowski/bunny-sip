import { Check, type LucideIcon } from 'lucide-react-native'
import { View } from 'react-native'
import { cn } from '@/lib/utils'
import { Icon } from './icon'
import { PressableScale } from './pressable-scale'
import { Text } from './text'

type ChipProps = {
  label: string
  selected?: boolean
  onPress?: () => void
  /** Leading icon; replaced by a check mark while selected, so the state never depends on colour alone. */
  icon?: LucideIcon
  /** 'radio' inside a single-choice ToggleGroup, 'checkbox' for multi-select. Default 'checkbox'. */
  role?: 'radio' | 'checkbox'
  disabled?: boolean
  className?: string
}

/** Selectable pill (radius 14, 48 dp tall). */
export function Chip({ label, selected = false, onPress, icon, role = 'checkbox', disabled, className }: ChipProps) {
  const leading = selected ? Check : icon
  return (
    <PressableScale
      haptic="select"
      accessibilityRole={role}
      accessibilityState={{ checked: selected, disabled: !!disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        'min-h-12 flex-row items-center justify-center gap-1.5 rounded-chip border-2 px-4 py-2',
        selected ? 'border-primary bg-primary' : 'border-border bg-card',
        disabled && 'opacity-50',
        className,
      )}
    >
      {leading && <Icon as={leading} size={18} strokeWidth={selected ? 3 : 2.25} color={selected ? 'primaryForeground' : 'foreground'} />}
      <Text variant="label" className={cn('text-[15px]', selected ? 'text-primary-foreground' : 'text-foreground')}>
        {label}
      </Text>
    </PressableScale>
  )
}

export type ToggleOption<T extends string> = { value: T; label: string; icon?: LucideIcon }

type GroupProps<T extends string> = {
  options: ToggleOption<T>[]
  value: T
  onValueChange: (value: T) => void
  /** Name of the choice, e.g. "Units". */
  accessibilityLabel: string
  /** Stretch chips to equal widths in one row (segmented look). Default false (chips wrap). */
  stretch?: boolean
  className?: string
}

/** Single choice from a few options (units, interval, drink amount presets). */
export function ToggleGroup<T extends string>({ options, value, onValueChange, accessibilityLabel, stretch, className }: GroupProps<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} className={cn('flex-row flex-wrap gap-2', className)}>
      {options.map((option) => (
        <Chip
          key={option.value}
          role="radio"
          label={option.label}
          icon={option.icon}
          selected={option.value === value}
          onPress={() => onValueChange(option.value)}
          className={stretch ? 'flex-1' : undefined}
        />
      ))}
    </View>
  )
}
