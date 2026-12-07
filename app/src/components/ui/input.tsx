import { useState, type ComponentRef, type Ref } from 'react'
import { TextInput, View, type TextInputProps } from 'react-native'
import { cn } from '@/lib/utils'
import { useThemeColors } from '@/theme/colors'
import { Text } from './text'

export type InputRef = ComponentRef<typeof TextInput>

type Props = TextInputProps & {
  className?: string
  /** Visible label above the field; also used as the accessibility label. */
  label?: string
  /** Helper text below the field. */
  hint?: string
  /** Error text below the field (replaces the hint and colours the border). */
  error?: string
  ref?: Ref<InputRef>
}

/** Text field with optional label, hint and inline error. 52 dp tall, pink focus border. */
export function Input({ className, label, hint, error, onFocus, onBlur, accessibilityLabel, ...props }: Props) {
  const colors = useThemeColors()
  const [focused, setFocused] = useState(false)
  const message = error ?? hint
  return (
    <View className="gap-1.5">
      {label && <Text variant="label">{label}</Text>}
      <TextInput
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={message}
        placeholderTextColor={colors.mutedForeground}
        selectionColor={colors.primary}
        cursorColor={colors.foreground}
        onFocus={(e) => {
          setFocused(true)
          onFocus?.(e)
        }}
        onBlur={(e) => {
          setFocused(false)
          onBlur?.(e)
        }}
        className={cn(
          'min-h-[52px] rounded-button border-2 border-input bg-card px-4 py-3 font-sans text-[17px] text-foreground',
          focused && 'border-primary',
          error && 'border-destructive',
          className,
        )}
        {...props}
      />
      {message && <Text variant="caption" className={cn(error && 'text-destructive')}>{message}</Text>}
    </View>
  )
}
