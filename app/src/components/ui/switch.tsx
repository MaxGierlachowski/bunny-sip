import { Switch as RNSwitch, type SwitchProps } from 'react-native'
import { haptic } from '@/lib/haptics'
import { useThemeColors } from '@/theme/colors'

/**
 * The platform switch in bunny colours. Use it only inside list rows (ListRow `trailing`), and give it
 * an `accessibilityLabel` that matches the row title.
 */
export function Switch({ onValueChange, ...props }: SwitchProps) {
  const colors = useThemeColors()
  return (
    <RNSwitch
      trackColor={{ false: colors.input, true: colors.primary }}
      thumbColor="#FFFFFF"
      ios_backgroundColor={colors.input}
      // react-native-web only: thumb colour while on.
      {...{ activeThumbColor: '#FFFFFF' }}
      onValueChange={(value) => {
        haptic.select()
        onValueChange?.(value)
      }}
      {...props}
    />
  )
}
