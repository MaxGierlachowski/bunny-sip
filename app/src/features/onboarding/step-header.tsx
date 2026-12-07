import { View } from 'react-native'
import { Text } from '@/components/ui'

export function StepHeader({ title, text }: { title: string; text: string }) {
  return (
    <View className="gap-2">
      <Text variant="display" className="text-[32px] leading-[38px]">
        {title}
      </Text>
      <Text className="text-muted-foreground">{text}</Text>
    </View>
  )
}
