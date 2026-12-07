import { View, type ViewProps } from 'react-native'
import { cn } from '@/lib/utils'
import { Text } from './text'

type Props = ViewProps & { className?: string }

/** Rounded (24) surface for grouped content. Soft shadow in light mode, a hairline border in dark mode. */
export function Card({ className, ...props }: Props) {
  return (
    <View
      className={cn('gap-3 rounded-card bg-card p-5 shadow-soft dark:border dark:border-border dark:shadow-none', className)}
      {...props}
    />
  )
}

export function CardTitle({ className, ...props }: React.ComponentProps<typeof Text>) {
  return <Text variant="headline" accessibilityRole="header" className={className} {...props} />
}

export function CardDescription({ className, ...props }: React.ComponentProps<typeof Text>) {
  return <Text variant="caption" className={cn('-mt-2', className)} {...props} />
}
