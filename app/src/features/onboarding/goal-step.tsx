import { Armchair, Bike, Footprints, Scale } from 'lucide-react-native'
import { View } from 'react-native'
import { MAX_GOAL_ML, MIN_GOAL_ML, recommendGoal, stepVolume, type Activity, type Units } from '@shared/index.ts'
import { Card, Chip, Stepper, Text, ToggleGroup } from '@/components/ui'
import { t } from '@/lib/lang'
import { amountLabel } from '@/features/today/format'
import { draftGoal } from './draft'
import type { StepProps } from './step'
import { StepHeader } from './step-header'

const LB_PER_KG = 2.20462

/** Step 2: units, optional weight and activity, the recommended goal and a stepper to adjust it. */
export function GoalStep({ draft, update }: StepProps) {
  const goal = draftGoal(draft)
  const recommended = recommendGoal({ weightKg: draft.weightKg, activity: draft.activity })

  return (
    <View className="gap-5">
      <StepHeader title={t('Dein Tagesziel', 'Your daily goal')} text={t('Ein Vorschlag zum Start. Du kannst ihn jederzeit ändern.', 'A suggestion to start with. Change it any time.')} />

      <ToggleGroup<Units>
        stretch
        accessibilityLabel={t('Einheit', 'Units')}
        options={[
          { value: 'ml', label: t('Milliliter', 'Millilitres') },
          { value: 'oz', label: t('Unzen (oz)', 'Ounces (oz)') },
        ]}
        value={draft.units}
        onValueChange={(units) => update({ units })}
      />

      <View className="gap-2.5">
        <Text variant="label">{t('Wie aktiv bist du?', 'How active are you?')}</Text>
        <ToggleGroup<Activity>
          accessibilityLabel={t('Aktivität', 'Activity')}
          options={[
            { value: 'low', label: t('Gemütlich', 'Relaxed'), icon: Armchair },
            { value: 'medium', label: t('Aktiv', 'Active'), icon: Footprints },
            { value: 'high', label: t('Sehr aktiv', 'Very active'), icon: Bike },
          ]}
          value={draft.activity}
          onValueChange={(activity) => update({ activity, goalMl: null })}
        />
      </View>

      <View className="gap-2.5">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text variant="label" className="flex-1">
            {t('Gewicht (optional)', 'Weight (optional)')}
          </Text>
          <Chip
            icon={Scale}
            label={draft.weightKg ? t('Angegeben', 'Added') : t('Angeben', 'Add')}
            selected={!!draft.weightKg}
            onPress={() => update({ weightKg: draft.weightKg ? null : 70, goalMl: null })}
          />
        </View>
        {draft.weightKg ? <WeightStepper kg={draft.weightKg} units={draft.units} onChange={(weightKg) => update({ weightKg, goalMl: null })} /> : null}
      </View>

      <Card className="gap-2 bg-secondary dark:border-0">
        <Text variant="caption" className="text-center text-foreground">
          {t(`Empfohlen: ${amountLabel(recommended, draft.units)} pro Tag`, `Recommended: ${amountLabel(recommended, draft.units)} a day`)}
        </Text>
        <Stepper
          value={goal}
          step={1}
          min={MIN_GOAL_ML}
          max={MAX_GOAL_ML}
          format={(v) => amountLabel(v, draft.units)}
          onChange={(next) => update({ goalMl: Math.min(MAX_GOAL_ML, Math.max(MIN_GOAL_ML, stepVolume(goal, draft.units, next > goal ? 1 : -1))) })}
          accessibilityLabel={t('Tagesziel', 'Daily goal')}
          decrementLabel={t('Weniger', 'Less')}
          incrementLabel={t('Mehr', 'More')}
        />
      </Card>
      <Text variant="caption" className="text-center">
        {t(
          'Ein Richtwert für gesunde Erwachsene. In der Schwangerschaft oder bei Erkrankungen frag bitte deine Ärztin oder deinen Arzt.',
          'A guide for healthy adults. If you are pregnant or unwell, please ask your doctor.',
        )}
      </Text>
    </View>
  )
}

function WeightStepper({ kg, units, onChange }: { kg: number; units: Units; onChange: (kg: number) => void }) {
  const lb = units === 'oz'
  const shown = lb ? Math.round(kg * LB_PER_KG) : kg
  return (
    <Stepper
      value={shown}
      step={lb ? 2 : 1}
      min={lb ? 66 : 30}
      max={lb ? 440 : 200}
      format={(v) => `${v} ${lb ? 'lb' : 'kg'}`}
      onChange={(v) => onChange(lb ? Math.round(v / LB_PER_KG) : v)}
      accessibilityLabel={t('Gewicht', 'Weight')}
      decrementLabel={t('Weniger', 'Less')}
      incrementLabel={t('Mehr', 'More')}
      className="rounded-card bg-card p-2"
    />
  )
}
