import { View } from 'react-native'
import { Bunny, type Mood } from '@/components/bunny/Bunny'
import { cn } from '@/lib/utils'
import { Button } from './button'
import { Text } from './text'

type Props = {
  title: string
  message?: string
  /** Label of the next-step button, e.g. "Log 250 ml". */
  actionLabel?: string
  onAction?: () => void
  /** Bunny mood for the illustration. Default 'sleepy'. */
  mood?: Mood
  className?: string
}

/** Warm empty state: a small (decorative) bunny, a short title, a line of help and the next action. */
export function EmptyState({ title, message, actionLabel, onAction, mood = 'sleepy', className }: Props) {
  return (
    <View className={cn('items-center gap-3 px-6 py-8', className)}>
      <Bunny mood={mood} size={112} decorative />
      <Text variant="headline" className="text-center text-[19px] leading-[24px]" accessibilityRole="header">
        {title}
      </Text>
      {message && <Text className="text-center text-muted-foreground">{message}</Text>}
      {actionLabel && onAction && (
        <Button className="mt-2 self-stretch" onPress={onAction}>
          {actionLabel}
        </Button>
      )}
    </View>
  )
}
