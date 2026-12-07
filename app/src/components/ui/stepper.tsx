import { Minus, Plus } from 'lucide-react-native'
import { View } from 'react-native'
import { haptic } from '@/lib/haptics'
import { cn } from '@/lib/utils'
import { Icon } from './icon'
import { PressableScale } from './pressable-scale'
import { Text } from './text'

type Props = {
  value: number
  onChange: (value: number) => void
  step?: number
  min?: number
  max?: number
  /** How the value is shown and spoken, e.g. `(v) => `${v} ml``. */
  format?: (value: number) => string
  /** What is adjusted, e.g. "Daily goal". */
  accessibilityLabel: string
  /** Labels for the two buttons (localise these). */
  decrementLabel?: string
  incrementLabel?: string
  className?: string
}

/**
 * Minus / value / plus. Each tick plays the selection haptic. Screen readers get one adjustable
 * element (swipe up/down) besides the two buttons.
 */
export function Stepper({
  value,
  onChange,
  step = 1,
  min = -Infinity,
  max = Infinity,
  format = String,
  accessibilityLabel,
  decrementLabel = 'Decrease',
  incrementLabel = 'Increase',
  className,
}: Props) {
  const set = (next: number) => {
    const clamped = Math.min(max, Math.max(min, next))
    if (clamped === value) return
    haptic.select()
    onChange(clamped)
  }
  const text = format(value)

  return (
    <View className={cn('flex-row items-center justify-between gap-3', className)}>
      <StepButton icon={Minus} label={decrementLabel} disabled={value <= min} onPress={() => set(value - step)} />
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ text }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => set(e.nativeEvent.actionName === 'increment' ? value + step : value - step)}
        className="flex-1 items-center"
      >
        <Text variant="number" className="text-center">
          {text}
        </Text>
      </View>
      <StepButton icon={Plus} label={incrementLabel} disabled={value >= max} onPress={() => set(value + step)} />
    </View>
  )
}

function StepButton({ icon, label, disabled, onPress }: { icon: typeof Plus; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <PressableScale
      haptic={false}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      className={cn('size-14 items-center justify-center rounded-full bg-secondary', disabled && 'opacity-40')}
    >
      <Icon as={icon} size={26} strokeWidth={2.75} />
    </PressableScale>
  )
}
