import { ChevronLeft, X } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Linking, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, Card, Text } from '@/components/ui'
import { locale } from '@/features/today/format'
import { track } from '@/lib/analytics'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import * as purchases from '@/lib/purchases'
import type { PlanOffer } from '@/lib/purchases'
import { toast } from '@/lib/toast'
import { useApp } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { BenefitRow, benefits } from './benefits'
import { buyTracked } from './buy'
import { Gradient } from './gradient'
import { ItemArt } from './item-art'
import { IMPRINT_URL, PLAY_URL, PRIVACY_URL, TERMS_URL, storeName } from './legal'
import { PlanOption, usePlans } from './plan-picker'
import { PlusBadge } from './plus-badge'
import { PlusButton } from './plus-button'
import type { PlusPlacement } from './state'
import { awaitPlus, hasOfficialAccount, refreshStore } from './store-api'
import { reminderDay, scheduleTrialReminder, TRIAL_REMINDER_DAYS } from './trial-reminder'
import { TrialTimeline } from './trial-timeline'

type Props = { placement: PlusPlacement; step?: 1 | 2; onClose: () => void }

const DAY = 86_400_000
const dateLabel = (days: number) => new Date(Date.now() + days * DAY).toLocaleDateString(locale, { day: 'numeric', month: 'long' })

/**
 * The two step paywall: what Plus brings, then the trial timeline and the plans (yearly preselected, the billed
 * price biggest). Close is visible from the first frame; "Not now" and the X lead straight back.
 */
export function Paywall({ placement, step: initialStep = 1, onClose }: Props) {
  const insets = useSafeAreaInsets()
  const colors = useThemeColors()
  const [step, setStep] = useState(initialStep)
  const dismiss = () => {
    track('paywall_closed', { placement, step: step === 1 ? 'benefits' : 'plans' })
    onClose()
  }

  useEffect(() => track(step === 1 ? 'paywall_viewed' : 'paywall_plans_viewed', { placement }), [step, placement])

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      {step === 1 && <Gradient kind="radial" colors={[colors.plusGround, colors.background]} />}
      <View className="h-[52px] flex-row items-center justify-between px-3">
        {step === 2 ? (
          <Button variant="ghost" size="icon" icon={ChevronLeft} accessibilityLabel={t('Zurück', 'Back')} haptic="select" onPress={() => setStep(1)} />
        ) : (
          <Text className="pl-2 font-sans-bold text-[14px] text-muted-foreground">{t('1 von 2', '1 of 2')}</Text>
        )}
        {step === 2 && <Text className="font-sans-bold text-[14px] text-muted-foreground">{t('2 von 2', '2 of 2')}</Text>}
        <Button variant="ghost" size="icon" icon={X} accessibilityLabel={t('Schließen', 'Close')} haptic="select" className="bg-card" onPress={dismiss} />
      </View>
      {step === 1 ? <Benefits onNext={() => setStep(2)} onClose={dismiss} /> : <Plans placement={placement} onClose={onClose} />}
    </View>
  )
}

function Benefits({ onNext, onClose }: { onNext: () => void; onClose: () => void }) {
  const name = useApp((s) => s.settings.bunnyName) || 'Hops'
  const fur = useApp((s) => s.settings.fur)
  return (
    <>
      <ScrollView className="flex-1" contentContainerClassName="gap-[18px] px-6 pb-3">
        <View className="items-center gap-2">
          <View className="-mb-1 flex-row items-end justify-center">
            <ItemArt id="cat" size={72} />
            <ItemArt id="wink" fur={fur} outfit="star-crown" size={120} />
            <ItemArt id="shiba" size={72} />
          </View>
          <PlusBadge size="lg" className="self-center" />
          <Text variant="title" className="text-center">
            {t(`${name} hat noch mehr drauf`, `${name} has more to show`)}
          </Text>
          <Text className="text-center font-sans-semibold text-[15px] leading-[21px] text-muted-foreground">
            {t('Trinken bleibt immer gratis. Plus macht eure Welt größer.', 'Drinking stays free forever. Plus makes your world bigger.')}
          </Text>
        </View>
        <View className="gap-3.5">
          {benefits(name, fur).map((b) => (
            <BenefitRow key={b.title} {...b} />
          ))}
        </View>
      </ScrollView>
      <View className="items-center gap-1.5 px-6 pt-2 pb-3">
        <PlusButton label={t('Weiter', 'Continue')} onPress={onNext} />
        <Button variant="ghost" size="sm" haptic="select" onPress={onClose}>
          <Text className="font-sans-bold text-[15px] text-muted-foreground">{t('Nicht jetzt', 'Not now')}</Text>
        </Button>
      </View>
    </>
  )
}

function Plans({ placement, onClose }: { placement: PlusPlacement; onClose: () => void }) {
  const name = useApp((s) => s.settings.bunnyName) || 'Hops'
  const offers = usePlans()
  const [plan, setPlan] = useState<PlanOffer['plan']>('yearly')
  const [busy, setBusy] = useState(false)
  const canBuy = purchases.available()

  const selected = offers?.find((o) => o.plan === plan) ?? offers?.[0]
  // The trial headline and timeline only where it can really be bought, and only for who still gets a trial.
  const trial = canBuy ? (selected?.trialDays ?? 0) : 0
  const remindOn = reminderDay(trial)
  const after = selected && (selected.plan === 'yearly' ? t(`${selected.price} im Jahr`, `${selected.price} a year`) : t(`${selected.price} im Monat`, `${selected.price} a month`))

  const choose = (next: PlanOffer['plan']) => {
    track('paywall_plan_selected', { placement, plan: next })
    setPlan(next)
  }

  const buy = async () => {
    if (!selected) return
    setBusy(true)
    try {
      if (await buyTracked(selected, placement)) {
        haptic.success()
        toast(t('Willkommen bei Plus!', 'Welcome to Plus!'), { id: `plus-${placement}` })
        void awaitPlus()
        void scheduleTrialReminder(selected.trialDays, name).catch(() => undefined)
        onClose()
      }
    } catch {
      toast.error(t('Der Kauf hat nicht geklappt. Versuch es bitte noch einmal.', "The purchase didn't work. Please try again."))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <ScrollView className="flex-1" contentContainerClassName="gap-[18px] px-6 pb-2">
        <View className="gap-1.5">
          <Text variant="title">{trial ? t(`Teste Plus ${trial} Tage gratis`, `Try Plus free for ${trial} days`) : t('Hol dir Plus', 'Get Plus')}</Text>
          {remindOn > 0 && (
            <Text className="font-sans-semibold text-[15px] leading-[21px] text-muted-foreground">
              {t('Kein Risiko: wir erinnern dich, bevor etwas kostet.', 'No risk: we remind you before anything costs money.')}
            </Text>
          )}
        </View>
        {remindOn > 0 && (
          <TrialTimeline
            steps={[
              { title: t('Heute', 'Today'), text: t('Alles von Plus ist sofort freigeschaltet.', 'Everything in Plus unlocks right away.') },
              {
                title: t(`Tag ${remindOn} · ${dateLabel(remindOn)}`, `Day ${remindOn} · ${dateLabel(remindOn)}`),
                text: t(
                  `${name} erinnert dich: Die Testwoche endet in ${TRIAL_REMINDER_DAYS} Tagen.`,
                  `${name} reminds you: the trial ends in ${TRIAL_REMINDER_DAYS} days.`,
                ),
              },
              {
                title: t(`Tag ${trial} · ${dateLabel(trial)}`, `Day ${trial} · ${dateLabel(trial)}`),
                text: t('Dein Jahr Plus startet. Vorher jederzeit kündbar.', 'Your year of Plus starts. Cancel any time before.'),
              },
            ]}
          />
        )}
        {canBuy ? (
          <View className="gap-3.5 pt-1.5" accessibilityRole="radiogroup">
            {offers === null && <Text className="text-center text-muted-foreground">{t('Preise werden geladen …', 'Loading prices …')}</Text>}
            {offers?.length === 0 && <Text className="text-center text-muted-foreground">{t('Der Store ist gerade nicht erreichbar.', 'The store cannot be reached right now.')}</Text>}
            {offers?.map((o) => (
              <PlanOption key={o.plan} offer={o} selected={o.plan === selected?.plan} badge={o.plan === 'yearly' ? saveBadge(offers) : undefined} onPress={() => choose(o.plan)} />
            ))}
          </View>
        ) : (
          <PlayNote />
        )}
      </ScrollView>
      <View className="items-center gap-2 px-6 pt-2 pb-2.5">
        {canBuy && (
          <>
            <PlusButton
              label={selected?.trialDays ? t('Gratiswoche starten', 'Start free week') : t('Plus starten', 'Start Plus')}
              sublabel={after && t(`danach ${after}, jederzeit kündbar`, `then ${after}, cancel any time`)}
              loading={busy}
              disabled={!selected}
              onPress={() => void buy()}
            />
            {selected && (
              <Text className="text-center font-sans-semibold text-[11.5px] leading-4 text-muted-foreground">
                {selected.trialDays
                  ? t(`${selected.trialDays} Tage gratis, dann ${after}. `, `${selected.trialDays} days free, then ${after}. `)
                  : t(`${after}. `, `${after}. `)}
                {t(`Verlängert sich automatisch, bis du in den Einstellungen von ${storeName} kündigst.`, `Renews automatically until you cancel in your ${storeName} settings.`)}
              </Text>
            )}
          </>
        )}
        <LegalLinks restore={canBuy} onRestored={onClose} />
      </View>
    </>
  )
}

/** "Spare 50 %" from the real prices, so the badge never claims a fake discount. */
function saveBadge(offers: PlanOffer[]) {
  const [year, month] = [offers.find((o) => o.plan === 'yearly'), offers.find((o) => o.plan === 'monthly')]
  const save = year && month ? Math.round((1 - year.value / (month.value * 12)) * 100) : 0
  return save >= 5 ? t(`Beliebt · Spare ${save} %`, `Popular · Save ${save}%`) : t('Beliebt', 'Popular')
}

/** The GitHub build cannot sell: Plus is bought in the Play version. */
export function PlayNote() {
  return (
    <Card className="items-center gap-3">
      <Text className="text-center font-sans-semibold text-[15px] leading-[21px] text-muted-foreground">
        {t(
          'Plus kaufst du in Bunny Sip aus Google Play. Diese Version von GitHub kann keine Käufe abschließen. Ein Plus, das du dort kaufst, gilt auch hier, wenn du angemeldet bist.',
          'Plus is bought in Bunny Sip from Google Play. This GitHub version cannot complete purchases. Plus bought there works here too when you are signed in.',
        )}
      </Text>
      <Button variant="secondary" onPress={() => void Linking.openURL(PLAY_URL)}>
        {t('In Google Play öffnen', 'Open in Google Play')}
      </Button>
    </Card>
  )
}

/** Restores store purchases (only ever on request) and reloads the server's store state. */
export function useRestore(onRestored?: () => void) {
  const [busy, setBusy] = useState(false)
  const restore = async () => {
    setBusy(true)
    try {
      const status = await purchases.restore()
      if (hasOfficialAccount()) await refreshStore().catch(() => undefined)
      toast(status.active ? t('Plus ist wieder da!', 'Plus is back!') : t('Keine Käufe gefunden.', 'No purchases found.'))
      if (status.active) onRestored?.()
    } catch {
      toast.error(t('Wiederherstellen hat nicht geklappt.', "Restoring didn't work."))
    } finally {
      setBusy(false)
    }
  }
  return { busy, restore: () => void restore() }
}

/** Restore, terms, privacy and imprint: always one tap away under every purchase button. */
export function LegalLinks({ restore, onRestored }: { restore: boolean; onRestored?: () => void }) {
  const restoring = useRestore(onRestored)
  const links = [
    ...(restore ? [{ label: t('Wiederherstellen', 'Restore'), onPress: restoring.restore }] : []),
    { label: t('Nutzungsbedingungen', 'Terms'), onPress: () => void Linking.openURL(TERMS_URL) },
    { label: t('Datenschutz', 'Privacy'), onPress: () => void Linking.openURL(PRIVACY_URL) },
    { label: t('Impressum', 'Imprint'), onPress: () => void Linking.openURL(IMPRINT_URL) },
  ]
  return (
    <View className="flex-row flex-wrap justify-center gap-x-3.5">
      {links.map((link) => (
        <Pressable key={link.label} accessibilityRole="link" disabled={restoring.busy} onPress={link.onPress} className="min-h-12 min-w-12 items-center justify-center px-0.5">
          <Text className="font-sans-extrabold text-[12px] text-muted-foreground">{link.label}</Text>
        </Pressable>
      ))}
    </View>
  )
}
