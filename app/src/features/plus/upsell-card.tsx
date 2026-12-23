import { X } from 'lucide-react-native'
import { useEffect, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Icon, Text } from '@/components/ui'
import { PURCHASES } from '@/lib/flags'
import { t } from '@/lib/lang'
import { useApp } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { Gradient, mix } from './gradient'
import { ItemArt } from './item-art'
import { PlusBadge } from './plus-badge'
import { usePlans } from './plan-picker'
import { PlusButton } from './plus-button'
import { openPlus, usePlus, usePlusStore } from './state'

type Props = { title: string; text: string; art: ReactNode; cta: string; onPress: () => void; onClose?: () => void }

/** Soft Plus upsell inside a screen, never full screen: badge, title, one line, a Plus button and art on the right. */
export function UpsellCard({ title, text, art, cta, onPress, onClose }: Props) {
  const colors = useThemeColors()
  return (
    <View className="flex-row items-end gap-1 overflow-hidden rounded-card pt-[18px] pl-[18px]" style={{ borderWidth: 1.5, borderColor: `${colors.plus}2E` }}>
      <Gradient colors={[colors.plusGround, mix(colors.plusGround, colors.epic, 0.82)]} angle={35} />
      {onClose && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Ausblenden', 'Dismiss')}
          onPress={onClose}
          className="absolute top-0 right-0 z-10 size-12 items-center justify-center"
        >
          <View className="size-7 items-center justify-center rounded-full bg-card/70">
            <Icon as={X} size={16} color="mutedForeground" />
          </View>
        </Pressable>
      )}
      <View className="flex-1 items-start gap-1.5 pb-[18px]">
        <PlusBadge size="sm" />
        <Text className="font-display text-[20px] leading-[25px]">{title}</Text>
        <Text className="font-sans-semibold text-[14px] leading-[19px] text-muted-foreground">{text}</Text>
        <View className="mt-1.5 self-stretch">
          <PlusButton size="md" label={cta} onPress={onPress} />
        </View>
      </View>
      <View className="-mr-1.5 -mb-2 w-28 items-center">{art}</View>
    </View>
  )
}

/**
 * The weekly soft upsell on Today: after a success (the weekly trail done and today's goal reached), at most once a
 * week, never for subscribers. Shown for the rest of that day unless closed.
 */
export function WeeklyUpsell({ weekKey, dayKey, success }: { weekKey: string; dayKey: string; success: boolean }) {
  const plus = usePlus()
  const seen = usePlusStore((s) => s.upsell)
  const setUpsell = usePlusStore((s) => s.setUpsell)
  const fresh = seen?.week !== weekKey
  const visible = PURCHASES && !plus && (fresh ? success : seen.day === dayKey && !seen.closed)

  useEffect(() => {
    if (visible && fresh) setUpsell({ week: weekKey, day: dayKey, closed: false })
  }, [visible, fresh, weekKey, dayKey, setUpsell])

  return visible ? <WinkUpsell onClose={() => setUpsell({ week: weekKey, day: dayKey, closed: true })} /> : null
}

/** The weekly card itself; loads the plans only when it shows, for the trial length on the button. */
function WinkUpsell({ onClose }: { onClose: () => void }) {
  const settings = useApp((s) => s.settings)
  const trial = usePlans()?.find((o) => o.plan === 'yearly')?.trialDays ?? 0
  const name = settings.bunnyName || 'Hops'
  return (
    <UpsellCard
      title={t(`${name} will dir zuzwinkern`, `${name} wants to wink at you`)}
      text={t('Mit Plus reagiert dein Hase auf jeden Schluck.', 'With Plus your bunny reacts to every sip.')}
      art={<ItemArt id="wink" fur={settings.fur} outfit={settings.outfit} size={112} />}
      cta={trial ? t(`${trial} Tage gratis testen`, `Try ${trial} days free`) : t('Plus ansehen', 'See Plus')}
      onPress={() => openPlus('upsell')}
      onClose={onClose}
    />
  )
}
