import { Moon, Sunrise, type LucideIcon } from 'lucide-react-native'
import { View } from 'react-native'
import { parseTime } from '@shared/index.ts'
import { Card, Icon, Stepper, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import type { ColorName } from '@/theme/colors'
import { amountLabel, locale } from '@/features/today/format'
import { draftGoal, minutesToTime } from './draft'
import type { StepProps } from './step'
import { StepHeader } from './step-header'

const STEP = 30
/** Sleep time is kept past midnight (up to 03:00 next day) so the stepper never wraps. */
const asLate = (time: string) => (parseTime(time) < 12 * 60 ? parseTime(time) + 1440 : parseTime(time))

/** Step 3: wake and sleep time in 30 minute steps, used for pace and reminders. */
export function RhythmStep({ draft, update }: StepProps) {
  const wake = parseTime(draft.wake)
  const sleep = asLate(draft.sleep)
  const hours = (sleep - wake) / 60
  const perHour = Math.round(draftGoal(draft) / Math.max(hours, 1) / 10) * 10

  return (
    <View className="gap-5">
      <StepHeader
        title={t('Dein Rhythmus', 'Your rhythm')}
        text={t(
          `So verteilt ${draft.bunnyName.trim() || 'Hops'} dein Ziel über den Tag und stupst dich nie nachts an.`,
          `${draft.bunnyName.trim() || 'Hops'} spreads your goal over your day and never nudges you at night.`,
        )}
      />
      <TimeCard
        icon={Sunrise}
        color="carrot"
        label={t('Ich stehe auf um', 'I wake up at')}
        value={wake}
        min={4 * 60}
        max={Math.min(12 * 60, sleep - 6 * 60)}
        onChange={(m) => update({ wake: minutesToTime(m) })}
      />
      <TimeCard
        icon={Moon}
        color="water"
        label={t('Ich gehe schlafen um', 'I go to bed at')}
        value={sleep}
        min={Math.max(18 * 60, wake + 6 * 60)}
        max={27 * 60}
        onChange={(m) => update({ sleep: minutesToTime(m) })}
      />
      <Text variant="caption" className="text-center text-[15px] leading-[21px]">
        {t(
          `${hours.toLocaleString(locale)} Stunden wach, also etwa ${amountLabel(perHour, draft.units)} pro Stunde.`,
          `${hours} hours awake, so about ${amountLabel(perHour, draft.units)} an hour.`,
        )}
      </Text>
    </View>
  )
}

type TimeCardProps = { icon: LucideIcon; color: ColorName; label: string; value: number; min: number; max: number; onChange: (m: number) => void }

function TimeCard({ icon, color, label, value, min, max, onChange }: TimeCardProps) {
  return (
    <Card className="gap-2 p-4">
      <View className="flex-row items-center gap-2">
        <Icon as={icon} size={20} color={color} />
        <Text variant="label">{label}</Text>
      </View>
      <Stepper
        value={value}
        step={STEP}
        min={min}
        max={max}
        format={minutesToTime}
        onChange={onChange}
        accessibilityLabel={label}
        decrementLabel={t('30 Minuten früher', '30 minutes earlier')}
        incrementLabel={t('30 Minuten später', '30 minutes later')}
      />
    </Card>
  )
}
