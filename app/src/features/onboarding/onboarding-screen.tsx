import { Bell, ChevronLeft } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { BackHandler, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'
import Animated, { FadeInLeft, FadeInRight, FadeOutLeft, FadeOutRight, LinearTransition } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, EdgeFade } from '@/components/ui'
import { Paywall } from '@/features/plus/paywall'
import { requestReminders } from '@/features/reminders'
import { track } from '@/lib/analytics'
import { t } from '@/lib/lang'
import * as purchases from '@/lib/purchases'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useApp } from '@/store'
import { draftFrom, draftSettings, type Draft } from './draft'
import { GoalStep } from './goal-step'
import { HelloStep } from './hello-step'
import { PlanStep } from './plan-step'
import { ReminderStep } from './reminder-step'
import { RhythmStep } from './rhythm-step'

const STEPS = [HelloStep, GoalStep, RhythmStep, ReminderStep, PlanStep]
/** Step names in the analytics funnel. */
const STEP_NAMES = ['hello', 'goal', 'rhythm', 'reminders', 'plan']
const REMINDERS = STEPS.indexOf(ReminderStep)

/**
 * First run: name the bunny, set the goal, the day rhythm, (optionally) reminders and "Dein Plan" with the result.
 * Skippable after step 1. Everything is saved at the end; completeOnboarding() then lets the root layout show the app.
 * After "Dein Plan" the Plus paywall shows once (where purchases are possible); closing it finishes too.
 */
export function OnboardingScreen() {
  const insets = useSafeAreaInsets()
  const [draft, setDraft] = useState<Draft>(() => draftFrom(useApp.getState().settings))
  const [step, setStep] = useState(0)
  const [forward, setForward] = useState(true)
  const [busy, setBusy] = useState(false)
  const [paywall, setPaywall] = useState(false)
  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))
  const go = (to: number) => {
    setForward(to > step)
    setStep(to)
  }
  const next = () => go(Math.min(step + 1, STEPS.length - 1))

  const save = () => useApp.getState().updateSettings(draftSettings(draft))
  const finish = (skipped = false) => {
    track('onboarding_completed', { skipped })
    save()
    useApp.getState().completeOnboarding()
  }

  // The paywall shows the saved bunny name; without purchases (GitHub build) onboarding just ends.
  const toPaywall = () => {
    if (!purchases.available()) return finish()
    save()
    setPaywall(true)
  }

  // Reminders need the saved rhythm before the permission prompt and the scheduling.
  const remind = async () => {
    save()
    setBusy(true)
    const granted = await requestReminders().catch(() => false)
    setBusy(false)
    track('reminders_answered', { granted })
    if (!granted && Platform.OS !== 'web') {
      toast(t('Kein Problem, du kannst Erinnerungen später in den Einstellungen einschalten.', 'No problem, you can turn on reminders later in Settings.'))
    }
    next()
  }

  const notNow = () => {
    track('reminders_answered', { granted: false })
    next()
  }

  useEffect(() => track('onboarding_step', { step: STEP_NAMES[step] }), [step])

  // Android back goes one step back instead of leaving the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 0) return false
      go(step - 1)
      return true
    })
    return () => sub.remove()
  })

  const Step = STEPS[step]
  const last = step === STEPS.length - 1

  if (paywall) return <Paywall placement="onboarding" onClose={() => finish()} />

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} className="flex-1 bg-background">
      <View className="min-h-16 flex-row items-center px-3" style={{ paddingTop: insets.top + 4 }}>
        <View className="flex-1 items-start">
          {step > 0 && <Button variant="ghost" size="icon" icon={ChevronLeft} accessibilityLabel={t('Zurück', 'Back')} onPress={() => go(step - 1)} haptic="select" />}
        </View>
        <Dots step={step} count={STEPS.length} />
        <View className="flex-1 items-end">
          {step > 0 && !last && (
            <Button variant="ghost" size="sm" onPress={() => finish(true)} haptic="select">
              {t('Überspringen', 'Skip')}
            </Button>
          )}
        </View>
      </View>

      <View className="flex-1">
        <ScrollView className="flex-1" contentContainerClassName="px-6 pt-4 pb-8" keyboardShouldPersistTaps="handled">
          <Animated.View key={step} entering={(forward ? FadeInRight : FadeInLeft).duration(320)} exiting={(forward ? FadeOutLeft : FadeOutRight).duration(180)}>
            <Step draft={draft} update={update} onNext={next} />
          </Animated.View>
        </ScrollView>
        <EdgeFade fade={20} />
        <EdgeFade edge="bottom" fade={24} />
      </View>

      <View className="gap-1 px-6 pt-2" style={{ paddingBottom: insets.bottom + 12 }}>
        {step === REMINDERS ? (
          <>
            <Button size="lg" icon={Bell} loading={busy} onPress={() => void remind()}>
              {t('Erinnere mich', 'Remind me')}
            </Button>
            <Button variant="ghost" onPress={notNow} disabled={busy} haptic="select">
              {t('Nicht jetzt', 'Not now')}
            </Button>
          </>
        ) : last ? (
          <Button size="lg" onPress={toPaywall}>
            {t('Weiter', 'Continue')}
          </Button>
        ) : (
          <Button size="lg" onPress={next}>
            {step === 0 ? t('Los geht’s', 'Let’s go') : t('Weiter', 'Continue')}
          </Button>
        )}
      </View>
    </KeyboardAvoidingView>
  )
}

function Dots({ step, count }: { step: number; count: number }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t(`Schritt ${step + 1} von ${count}`, `Step ${step + 1} of ${count}`)}
      className="flex-row items-center justify-center gap-2 px-2"
    >
      {Array.from({ length: count }, (_, i) => (
        <Animated.View key={i} layout={LinearTransition.duration(250)} className={cn('h-2 rounded-full', i === step ? 'w-7 bg-primary' : i < step ? 'w-2 bg-primary/50' : 'w-2 bg-input')} />
      ))}
    </View>
  )
}
