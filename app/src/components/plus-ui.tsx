import { Image } from 'expo-image'
import { Sparkles, X } from 'lucide-react-native'
import { useColorScheme, View } from 'react-native'
import type { Rarity } from '@shared/index.ts'
import { itemArt } from '@/components/bunny/art'
import { Button, Icon, PressableScale, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'

/**
 * Plus brand parts (Doop: PlusBadge, RarityPill, PlusButton, UpsellCard). Plus stays berry and legendary amber gold
 * in every colour theme, so these colours are fixed instead of theme tokens.
 */
export const PLUS = { light: '#C93A74', dark: '#FF8FC0', soft: '#FF8FB1' }
export const PLUS_GRADIENT = `linear-gradient(90deg, ${PLUS.light}, ${PLUS.soft})`
export const LEGENDARY = { light: '#A85D12', dark: '#FFC061', soft: '#FFB347' }
const LEGENDARY_GRADIENT = `linear-gradient(90deg, ${LEGENDARY.soft}, ${PLUS.soft})`

/** Text and background classes of the Plus colours. */
export const plusText = 'text-[#C93A74] dark:text-[#FF8FC0]'
export const plusGround = 'bg-[#FFEAF3] dark:bg-[#3A2234]'
export const legendaryText = 'text-[#A85D12] dark:text-[#FFC061]'
export const legendaryGround = 'bg-[#FFF2DB] dark:bg-[#3B2C16]'

/** Plus and legendary colour of the current appearance, for icons and SVG. */
export function usePlusColors() {
  const dark = useColorScheme() === 'dark'
  return { plus: dark ? PLUS.dark : PLUS.light, ground: dark ? '#3A2234' : '#FFEAF3', legendary: dark ? LEGENDARY.dark : LEGENDARY.light }
}

/** "✦ PLUS": solid on Plus surfaces, soft as a quiet status. */
export function PlusBadge({ tone = 'solid', size = 'sm' }: { tone?: 'solid' | 'soft'; size?: 'sm' | 'md' }) {
  const solid = tone === 'solid'
  const { plus } = usePlusColors()
  return (
    <View
      accessibilityLabel="Plus"
      className={cn('flex-row items-center gap-1 self-center rounded-full', size === 'sm' ? 'px-2 py-0.5' : 'px-2.5 py-1', !solid && plusGround)}
      style={solid ? { backgroundImage: PLUS_GRADIENT } : undefined}
    >
      <Icon as={Sparkles} size={size === 'sm' ? 11 : 13} strokeWidth={2.75} color={solid ? '#FFFFFF' : plus} />
      <Text className={cn('font-sans-bold uppercase tracking-wider', size === 'sm' ? 'text-[11px] leading-[14px]' : 'text-[13px] leading-[16px]', solid ? 'text-white' : plusText)}>Plus</Text>
    </View>
  )
}

/** Rarity label; legendary in amber gold. */
export function RarityPill({ rarity = 'legendary', label }: { rarity?: Rarity; label?: string }) {
  const text = label ?? (rarity === 'legendary' ? t('Legendär', 'Legendary') : rarity === 'epic' ? 'Epic' : t('Normal', 'Normal'))
  return (
    <View
      className={cn('self-center rounded-full px-2.5 py-0.5', rarity === 'epic' && 'bg-[#9B6BFF]', rarity === 'normal' && 'bg-muted')}
      style={rarity === 'legendary' ? { backgroundImage: LEGENDARY_GRADIENT, backgroundColor: LEGENDARY.soft } : undefined}
    >
      <Text className={cn('font-sans-bold text-[12px] leading-[16px]', rarity === 'epic' ? 'text-white' : 'text-[#3B2F3A]', !label && 'uppercase tracking-wider text-[11px]')}>{text}</Text>
    </View>
  )
}

/** The call to action on Plus surfaces, in the Plus gradient. */
export function PlusButton({ children, onPress, className }: { children: string; onPress: () => void; className?: string }) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={children} className={cn('min-h-12 items-center justify-center rounded-button px-5 py-3', className)} style={{ backgroundImage: PLUS_GRADIENT, backgroundColor: PLUS.light }}>
      <Text variant="label" className="text-center text-white">
        {children}
      </Text>
    </PressableScale>
  )
}

/** Soft upsell and the gate of locked sections: badge, title, text, one button and the mystery box. */
export function UpsellCard({ title, text, cta, onPress, onClose }: { title: string; text: string; cta: string; onPress: () => void; onClose?: () => void }) {
  return (
    <View className={cn('gap-2 overflow-hidden rounded-card border border-[#FF8FB1]/50 p-5', plusGround)}>
      <View className="flex-row items-center justify-between">
        <PlusBadge />
        {onClose && <Button variant="ghost" size="icon" icon={X} accessibilityLabel={t('Schließen', 'Close')} className="-my-3 -mr-3" onPress={onClose} haptic="select" />}
      </View>
      <View className="flex-row items-end gap-2">
        <View className="flex-1 gap-2">
          <Text variant="headline" className="text-[20px] leading-[25px]">
            {title}
          </Text>
          <Text className="text-[15px] leading-[21px] text-muted-foreground">{text}</Text>
          <PlusButton onPress={onPress} className="mt-2">
            {cta}
          </PlusButton>
        </View>
        <Image source={itemArt['mystery-box']} style={{ width: 84, height: 84 }} contentFit="contain" accessibilityElementsHidden />
      </View>
    </View>
  )
}
