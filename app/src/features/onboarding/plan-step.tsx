import { BellRing, GlassWater, type LucideIcon } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { dayKey, daySlots } from '@shared/index.ts'
import { Bunny } from '@/components/bunny/Bunny'
import { Coin } from '@/components/bunny/Coin'
import { Icon, Text } from '@/components/ui'
import { amountLabel, locale } from '@/features/today/format'
import { t } from '@/lib/lang'
import { useApp } from '@/store'
import type { ColorName } from '@/theme/colors'
import { draftGoal, draftSettings } from './draft'
import type { StepProps } from './step'

const GLASS_ML = 250

/** Step 5 "Dein Plan": the personal result before the paywall (aha moment first). */
export function PlanStep({ draft }: StepProps) {
  const stored = useApp((s) => s.settings)
  const settings = { ...stored, ...draftSettings(draft) }
  const goal = draftGoal(draft)
  const name = settings.bunnyName
  const reminders = settings.reminders.enabled ? daySlots(settings, dayKey(new Date(), settings.dayStart)).length : 0
  const big = draft.units === 'ml' ? t(`${(goal / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} Liter`, `${(goal / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} litres`) : amountLabel(goal, draft.units)

  return (
    <View className="gap-[18px]">
      <View className="items-center">
        <View className="absolute bottom-2 size-44 rounded-full bg-secondary" />
        <Bunny mood="celebrating" size={140} decorative />
      </View>
      <View className="items-center gap-1.5">
        <Text className="font-sans-extrabold text-[13px] tracking-[0.08em] text-muted-foreground uppercase">{t('Dein Plan ist fertig', 'Your plan is ready')}</Text>
        <Text variant="display" accessibilityRole="header" className="text-center text-water-deep">
          {big}
        </Text>
        <Text className="text-center text-muted-foreground">
          {draft.weightKg
            ? t(`${name} hat dein Ziel aus Gewicht, Aktivität und Tagesrhythmus berechnet.`, `${name} worked out your goal from weight, activity and daily rhythm.`)
            : t(`${name} hat dein Ziel aus Aktivität und Tagesrhythmus berechnet.`, `${name} worked out your goal from activity and daily rhythm.`)}
        </Text>
      </View>
      <View className="gap-2.5">
        {reminders > 0 ? (
          <Fact icon={BellRing} color="primary" title={t(`${reminders} sanfte Erinnerungen`, `${reminders} gentle reminders`)} text={t(`zwischen ${settings.wake} und ${settings.sleep} Uhr`, `between ${settings.wake} and ${settings.sleep}`)} />
        ) : (
          <Fact icon={BellRing} color="primary" title={t('Erinnerungen sind aus', 'Reminders are off')} text={t('Du kannst sie jederzeit einschalten', 'You can turn them on any time')} />
        )}
        <Fact icon={GlassWater} color="waterDeep" title={t(`etwa ${Math.round(goal / GLASS_ML)} Gläser am Tag`, `about ${Math.round(goal / GLASS_ML)} glasses a day`)} text={t('Tee und Saft zählen mit', 'Tea and juice count too')} />
        <Fact art={<Coin size={22} />} title={t('Münzen für jedes halbe Ziel', 'Coins for every half goal')} text={t('für Outfits im Hasenbau', 'for outfits in the burrow')} />
      </View>
    </View>
  )
}

function Fact({ icon, color, art, title, text }: { icon?: LucideIcon; color?: ColorName; art?: ReactNode; title: string; text: string }) {
  return (
    <View accessible accessibilityLabel={`${title}, ${text}`} className="flex-row items-center gap-3 rounded-[18px] bg-card px-3.5 py-3 shadow-soft dark:border dark:border-border dark:shadow-none">
      <View className="size-10 items-center justify-center rounded-xl bg-secondary">{icon ? <Icon as={icon} size={20} color={color} /> : art}</View>
      <View className="flex-1">
        <Text className="font-sans-extrabold text-[16px] leading-5">{title}</Text>
        <Text className="font-sans-semibold text-[13px] leading-[18px] text-muted-foreground">{text}</Text>
      </View>
    </View>
  )
}
