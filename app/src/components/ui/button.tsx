import { cva, type VariantProps } from 'class-variance-authority'
import type { LucideIcon } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { cn } from '@/lib/utils'
import { useThemeColors, type ColorName } from '@/theme/colors'
import { Icon } from './icon'
import { PressableScale, type PressableScaleProps } from './pressable-scale'
import { Text } from './text'

const buttonVariants = cva('flex-row items-center justify-center gap-2 rounded-button', {
  variants: {
    variant: {
      primary: 'bg-primary',
      secondary: 'bg-secondary',
      outline: 'border-2 border-input bg-transparent',
      ghost: 'bg-transparent',
      destructive: 'bg-destructive/10',
    },
    size: {
      sm: 'min-h-12 px-4 py-2',
      md: 'min-h-14 px-5 py-3',
      lg: 'min-h-16 px-6 py-3',
      icon: 'size-12 rounded-full',
    },
  },
  compoundVariants: [{ variant: 'outline', size: 'icon', className: 'border-2' }],
  defaultVariants: { variant: 'primary', size: 'md' },
})

type Variant = NonNullable<VariantProps<typeof buttonVariants>['variant']>

const foreground: Record<Variant, { text: string; icon: ColorName }> = {
  primary: { text: 'text-primary-foreground', icon: 'primaryForeground' },
  secondary: { text: 'text-foreground', icon: 'foreground' },
  outline: { text: 'text-foreground', icon: 'foreground' },
  ghost: { text: 'text-foreground', icon: 'foreground' },
  destructive: { text: 'text-destructive', icon: 'destructive' },
}

export type ButtonProps = Omit<PressableScaleProps, 'children'> &
  VariantProps<typeof buttonVariants> & {
    /** Label text (or custom content). Icon-only buttons need `accessibilityLabel`. */
    children?: ReactNode
    /** Lucide icon shown before the label. */
    icon?: LucideIcon
    /** Shows a spinner and disables the button. */
    loading?: boolean
  }

/**
 * Button. Variants: primary (pink, one per screen), secondary, outline, ghost, destructive.
 * Sizes: sm (48), md (56, default), lg (64), icon (48 round). Press scale spring and a light haptic built in.
 */
export function Button({ variant, size, icon, loading, disabled, children, className, ...props }: ButtonProps) {
  const colors = useThemeColors()
  const fg = foreground[variant ?? 'primary']
  const inactive = disabled || loading
  return (
    <PressableScale
      disabled={inactive}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      className={cn(buttonVariants({ variant, size }), inactive && 'opacity-50', className)}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={colors[fg.icon]} />
      ) : (
        icon && <Icon as={icon} color={fg.icon} size={size === 'lg' ? 24 : 22} />
      )}
      {typeof children === 'string' ? (
        <Text variant="label" className={cn('text-center', fg.text, size === 'lg' && 'text-[18px] leading-[22px]')}>
          {children}
        </Text>
      ) : (
        children && <View>{children}</View>
      )}
    </PressableScale>
  )
}
