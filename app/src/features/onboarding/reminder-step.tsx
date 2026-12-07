import { Bell } from 'lucide-react-native'
import { View } from 'react-native'
import { reminderCopy } from '@shared/index.ts'
import { Bunny } from '@/components/bunny/Bunny'
import { Icon, Text } from '@/components/ui'
import { lang, t } from '@/lib/lang'
import type { StepProps } from './step'
import { StepHeader } from './step-header'

/** Step 4: priming before the OS permission, with a preview of what a reminder looks like. */
export function ReminderStep({ draft }: StepProps) {
  const name = draft.bunnyName.trim() || 'Hops'
  return (
    <View className="gap-6">
      <StepHeader
        title={t('Sanfte Erinnerungen?', 'Gentle reminders?')}
        text={t(
          `${name} stupst dich zwischen ${draft.wake} und ${draft.sleep} ab und zu an. Nie nachts, nie direkt nach einem Schluck und nicht mehr, sobald dein Ziel erreicht ist.`,
          `${name} nudges you now and then between ${draft.wake} and ${draft.sleep}. Never at night, never right after a sip and not once your goal is reached.`,
        )}
      />
      <View className="items-center">
        <Bunny mood="happy" size={140} decorative />
      </View>
      <View
        accessible
        accessibilityLabel={t('Beispiel einer Erinnerung', 'Example reminder')}
        className="flex-row items-center gap-3 rounded-card bg-card p-4 shadow-soft dark:border dark:border-border dark:shadow-none"
      >
        <View className="size-11 items-center justify-center rounded-chip bg-primary">
          <Icon as={Bell} size={22} color="primaryForeground" />
        </View>
        <View className="flex-1 gap-0.5">
          <Text variant="label">{t('Zeit für einen Schluck', 'Time for a sip')}</Text>
          <Text variant="caption" className="text-[14px] leading-[19px]">
            {reminderCopy(1, lang, name)}
          </Text>
        </View>
      </View>
    </View>
  )
}
