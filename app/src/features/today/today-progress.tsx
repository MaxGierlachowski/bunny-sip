import { CircleCheck, Droplet } from 'lucide-react-native'
import { View } from 'react-native'
import { THIRSTY_MARGIN_ML, toDisplay, type TodayStats, type Units } from '@shared/index.ts'
import { Icon, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { amountLabel, locale, volumeLabel } from './format'

/** Big "1.250 / 2.000 ml", what is left and a kind pace hint. One element for screen readers. */
export function TodayProgress({ stats, units, name }: { stats: TodayStats; units: Units; name: string }) {
  const { drankMl, goalMl, remainingMl } = stats
  const reached = drankMl >= goalMl
  const percent = Math.round((drankMl / Math.max(goalMl, 1)) * 100)
  const spoken = t(
    `Heute: ${volumeLabel(drankMl, units)} von ${volumeLabel(goalMl, units)}, ${percent} Prozent des Ziels.`,
    `Today: ${volumeLabel(drankMl, units)} of ${volumeLabel(goalMl, units)}, ${percent} percent of goal.`,
  )

  return (
    <View accessible accessibilityLabel={spoken} className="items-center gap-2">
      <View className="flex-row flex-wrap items-baseline justify-center gap-x-2">
        <Text variant="display" className="text-[48px] leading-[54px]" testID="today-total">
          {toDisplay(drankMl, units).toLocaleString(locale)}
        </Text>
        <Text variant="headline" className="font-display-medium text-[22px] leading-[28px] text-muted-foreground">
          / {amountLabel(goalMl, units)}
        </Text>
      </View>
      <View className="flex-row flex-wrap items-center justify-center gap-2">
        {reached ? (
          <Pill icon={CircleCheck} tone="mint">
            {drankMl > goalMl ? t(`Ziel erreicht · +${amountLabel(drankMl - goalMl, units)}`, `Goal reached · +${amountLabel(drankMl - goalMl, units)}`) : t('Ziel erreicht', 'Goal reached')}
          </Pill>
        ) : (
          <Pill icon={Droplet} tone="water">
            {t(`Noch ${amountLabel(remainingMl, units)}`, `${amountLabel(remainingMl, units)} to go`)}
          </Pill>
        )}
        <Text variant="caption" className="text-center text-[15px] leading-[20px]">
          {paceHint(stats, name)}
        </Text>
      </View>
    </View>
  )
}

function paceHint({ drankMl, goalMl, paceMl }: TodayStats, name: string): string {
  if (drankMl >= goalMl) return t(`${name} ist stolz auf dich!`, `${name} is proud of you!`)
  if (drankMl === 0) return t('Ein Glas zum Start?', 'A glass to start?')
  if (drankMl < paceMl - THIRSTY_MARGIN_ML) return t('Ein bisschen hinterher, ein Glas würde helfen.', 'A little behind, a glass would help.')
  return t('Gut im Plan!', 'On track!')
}

function Pill({ icon, tone, children }: { icon: typeof Droplet; tone: 'mint' | 'water'; children: string }) {
  return (
    <View className={tone === 'mint' ? 'flex-row items-center gap-1.5 rounded-full bg-mint/20 px-3 py-1.5' : 'flex-row items-center gap-1.5 rounded-full bg-water/15 px-3 py-1.5'}>
      <Icon as={icon} size={16} color={tone === 'mint' ? 'mint' : 'waterDeep'} strokeWidth={2.75} />
      <Text variant="label" className="text-[14px] leading-[18px]">
        {children}
      </Text>
    </View>
  )
}
