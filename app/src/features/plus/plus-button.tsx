import { ActivityIndicator, View } from 'react-native'
import { PressableScale, Text } from '@/components/ui'
import { cn } from '@/lib/utils'
import { Gradient, usePlusGradient } from './gradient'

type Props = { label: string; sublabel?: string; size?: 'lg' | 'md'; loading?: boolean; disabled?: boolean; onPress: () => void; accessibilityLabel?: string }

/** The purchase button of Plus surfaces: Plus gradient, white bold label, optional second line. Replaces the primary there. */
export function PlusButton({ label, sublabel, size = 'lg', loading, disabled, onPress, accessibilityLabel }: Props) {
  const colors = usePlusGradient()
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      aria-busy={!!loading}
      accessibilityLabel={accessibilityLabel ?? [label, sublabel].filter(Boolean).join(', ')}
      className={cn(
        'w-full items-center justify-center overflow-hidden px-5 py-2',
        size === 'lg' ? 'min-h-16 rounded-button' : 'min-h-[52px] rounded-2xl',
        (disabled || loading) && 'opacity-60',
      )}
      style={{ boxShadow: `0 8px 20px ${colors[0]}4D` }}
    >
      <Gradient colors={colors} angle={20} />
      {loading ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <View className="items-center gap-px">
          <Text className={cn('text-center font-sans-extrabold text-white', size === 'lg' ? 'text-[18px] leading-[22px]' : 'text-[16px] leading-[20px]')}>{label}</Text>
          {sublabel && <Text className="text-center font-sans-bold text-[12px] leading-4 text-white/85">{sublabel}</Text>}
        </View>
      )}
    </PressableScale>
  )
}
