import { Bell, Gift, Sparkles, type LucideIcon } from 'lucide-react-native'
import { View } from 'react-native'
import { Icon, Text } from '@/components/ui'
import { cn } from '@/lib/utils'
import { Gradient } from './gradient'
import { useThemeColors } from '@/theme/colors'

const ICONS: LucideIcon[] = [Sparkles, Bell, Gift]

/** Honest trial timeline: today everything, a reminder before the end, the billing day. Three rows on a line. */
export function TrialTimeline({ steps }: { steps: { title: string; text: string }[] }) {
  const colors = useThemeColors()
  return (
    <View className="gap-[18px]">
      <View className="absolute top-5 bottom-5 left-[18.5px] w-[3px] overflow-hidden rounded-sm">
        <Gradient colors={[colors.plus, colors.plusGround]} angle={90} />
      </View>
      {steps.map((step, i) => (
        <View key={step.title} accessible accessibilityLabel={`${step.title}. ${step.text}`} className="flex-row items-start gap-3.5">
          <View className={cn('size-10 items-center justify-center rounded-full', i === 0 ? 'bg-plus' : 'bg-plus-ground')} style={{ boxShadow: `0 0 0 4px ${colors.background}` }}>
            <Icon as={ICONS[i]} size={18} color={i === 0 ? '#FFFFFF' : 'plus'} />
          </View>
          <View className="flex-1 gap-0.5 pt-px">
            <Text className="font-sans-extrabold text-[16px] leading-5">{step.title}</Text>
            <Text className="font-sans-semibold text-[14px] leading-[19px] text-muted-foreground">{step.text}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}
