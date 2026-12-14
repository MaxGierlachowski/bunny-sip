import { Sparkles } from 'lucide-react-native'
import { View } from 'react-native'
import { Icon, Text } from '@/components/ui'
import { cn } from '@/lib/utils'
import { useThemeColors } from '@/theme/colors'
import { Gradient, usePlusGradient } from './gradient'

const SIZES = {
  sm: { box: 'h-[18px] gap-[3px] pl-[5px] pr-[7px]', text: 'text-[9.5px]', icon: 10 },
  md: { box: 'h-[22px] gap-1 pl-[7px] pr-[9px]', text: 'text-[11px]', icon: 12 },
  lg: { box: 'h-7 gap-[5px] pl-[9px] pr-3', text: 'text-[13px]', icon: 14 },
}

/**
 * The Plus mark: sparkle and PLUS in a pill. solid = Plus gradient with white text (paywall, tiles, headers),
 * soft = plus ground with berry text (inline), gold = legendary sheen.
 */
export function PlusBadge({
  size = 'md',
  tone = 'solid',
  label = 'PLUS',
  className,
}: {
  size?: keyof typeof SIZES
  tone?: 'solid' | 'soft' | 'gold'
  label?: string
  className?: string
}) {
  const colors = useThemeColors()
  const plus = usePlusGradient()
  const s = SIZES[size]
  const fg = tone === 'solid' ? '#FFFFFF' : tone === 'soft' ? colors.plus : '#3B2F3A'
  return (
    <View className={cn('flex-row items-center self-start overflow-hidden rounded-full', s.box, tone === 'soft' && 'bg-plus-ground', className)}>
      {tone === 'solid' && <Gradient colors={plus} angle={30} />}
      {tone === 'gold' && <Gradient colors={[colors.coinLight, colors.legendarySoft]} angle={30} />}
      {/* In a View, so web paints the bare svg above the absolute gradient. */}
      <View>
        <Icon as={Sparkles} size={s.icon} color={fg} />
      </View>
      <Text className={cn('font-sans-extrabold tracking-[0.08em]', s.text)} style={{ color: fg }}>
        {label}
      </Text>
    </View>
  )
}
