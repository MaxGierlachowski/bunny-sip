import { useUpdateProgress } from '@mxgi/app-kit/native'
import Constants from 'expo-constants'
import { router, useIsFocused } from 'expo-router'
import { ChartNoAxesColumn, Download, FileSpreadsheet, FileText, Info, Landmark, LayoutGrid, Lightbulb, MessageCircle, Scale, ScrollText, ShieldCheck, Star, UserRound, Users, Vibrate, Watch } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Linking, Platform, View } from 'react-native'
import { MAX_GOAL_ML, MIN_GOAL_ML, fromDisplay, recommendGoal, toDisplay, volumeStep, type Activity } from '@shared/index.ts'
import { Bunny } from '@/components/bunny/Bunny'
import { Button, ListRow, Sheet, Stepper, Text, ToggleGroup } from '@/components/ui'
import { enableFriendPush } from '@/features/friends/push'
import { IMPRINT_URL, PRIVACY_URL, TERMS_URL } from '@/features/plus/legal'
import { checkSupport, useSupport } from '@/features/support/data'
import { canOpenStorePage, openStorePage } from '@/features/support/review'
import { SyncRow } from '@/features/sync/SyncRow'
import { analyticsAvailable, setConsent, useAnalytics } from '@/lib/analytics'
import { apkUpdater, canSelfUpdate, currentRelease } from '@/lib/appUpdate'
import { locale } from '@/features/today/format'
import { useSession } from '@/lib/auth'
import { t } from '@/lib/lang'
import { supported as notificationsSupported } from '@/lib/notifications'
import { toast } from '@/lib/toast'
import { useApp } from '@/store'
import { addWidget } from '@/widgets/pin'
import { CupsSection } from './CupsSection'
import { exportCsv } from './export'
import { Block, Screen, Section } from './parts'
import { PlusSection } from './PlusSection'
import { usePrefs } from './prefs'
import { RemindersSection, RhythmSection } from './RemindersSection'
import { ThemeSection } from './ThemeSection'
import { checkForUpdate, useUpdate } from './update'

/** Settings tab (PLAN 2.1.5). Light or dark follows the system; the colour theme is picked here. */
export function SettingsScreen() {
  return (
    <Screen title={t('Einstellungen', 'Settings')}>
      <ThemeSection />
      <PlusSection />
      <GoalSection />
      <UnitsSection />
      <CupsSection />
      <RhythmSection />
      <RemindersSection />
      <FriendAlertsSection />
      <AccountSection />
      <HelpSection />
      <AppSection />
      <AboutSection />
    </Screen>
  )
}

const activityLabel = (a: Activity) => ({ low: t('Wenig', 'Low'), medium: t('Mittel', 'Medium'), high: t('Viel', 'High') })[a]

function GoalSection() {
  const settings = useApp((s) => s.settings)
  const updateSettings = useApp((s) => s.updateSettings)
  const [bodyOpen, setBodyOpen] = useState(false)
  const { goalMl, units, weightKg, activity } = settings
  const recommended = recommendGoal({ weightKg, activity })
  const body = weightKg ? `${weightKg} kg · ${activityLabel(activity ?? 'low')}` : t('Nicht angegeben', 'Not set')

  return (
    <Section title={t('Ziel', 'Goal')}>
      <Block>
        <Stepper
          value={toDisplay(goalMl, units)}
          step={volumeStep(units) * (units === 'oz' ? 2 : 1)}
          min={toDisplay(MIN_GOAL_ML, units)}
          max={toDisplay(MAX_GOAL_ML, units)}
          onChange={(v) => updateSettings({ goalMl: fromDisplay(v, units) })}
          format={(v) => `${v.toLocaleString(locale)} ${units}`}
          accessibilityLabel={t('Tagesziel', 'Daily goal')}
          decrementLabel={t('Ziel verringern', 'Decrease goal')}
          incrementLabel={t('Ziel erhöhen', 'Increase goal')}
        />
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text variant="caption" className="flex-1 text-[15px] leading-[20px]">
            {t('Empfohlen', 'Recommended')}: {toDisplay(recommended, units).toLocaleString(locale)} {units}
          </Text>
          <Button variant="secondary" size="sm" disabled={recommended === goalMl} onPress={() => updateSettings({ goalMl: recommended })}>
            {t('Übernehmen', 'Use it')}
          </Button>
        </View>
      </Block>
      <ListRow icon={Scale} iconColor="mutedForeground" title={t('Gewicht und Aktivität', 'Weight and activity')} subtitle={body} onPress={() => setBodyOpen(true)} />
      {bodyOpen && <BodySheet onClose={() => setBodyOpen(false)} />}
    </Section>
  )
}

/** Weight and activity for the recommendation. */
function BodySheet({ onClose }: { onClose: () => void }) {
  const weightKg = useApp((s) => s.settings.weightKg)
  const activity = useApp((s) => s.settings.activity ?? 'low')
  const updateSettings = useApp((s) => s.updateSettings)
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={t('Gewicht und Aktivität', 'Weight and activity')}
      description={t('Wird nur für die Empfehlung genutzt.', 'Only used for the recommendation.')}
      closeLabel={t('Schließen', 'Close')}
      footer={(close) => <Button onPress={() => close()}>{t('Fertig', 'Done')}</Button>}
    >
      <Text variant="label">{t('Gewicht', 'Weight')}</Text>
      <Stepper
        value={weightKg ?? 70}
        min={30}
        max={200}
        onChange={(v) => updateSettings({ weightKg: v })}
        format={(v) => `${v} kg`}
        accessibilityLabel={t('Gewicht', 'Weight')}
        decrementLabel={t('Weniger', 'Less')}
        incrementLabel={t('Mehr', 'More')}
      />
      <Text variant="label">{t('Bewegung am Tag', 'Daily activity')}</Text>
      <ToggleGroup<Activity>
        stretch
        accessibilityLabel={t('Bewegung am Tag', 'Daily activity')}
        value={activity}
        onValueChange={(a) => updateSettings({ activity: a, weightKg: weightKg ?? 70 })}
        options={(['low', 'medium', 'high'] as const).map((a) => ({ value: a, label: activityLabel(a) }))}
      />
    </Sheet>
  )
}

function UnitsSection() {
  const units = useApp((s) => s.settings.units)
  const updateSettings = useApp((s) => s.updateSettings)
  return (
    <Section title={t('Einheiten', 'Units')}>
      <Block>
        <ToggleGroup
          stretch
          accessibilityLabel={t('Einheit', 'Unit')}
          value={units}
          onValueChange={(u) => updateSettings({ units: u })}
          options={[
            { value: 'ml', label: t('Milliliter (ml)', 'Millilitres (ml)') },
            { value: 'oz', label: t('Unzen (oz)', 'Ounces (oz)') },
          ]}
        />
      </Block>
    </Section>
  )
}

/** Pushes when friends drink or reach their goal (the server reads the synced setting). Signed in only. */
function FriendAlertsSection() {
  const { signedIn } = useSession()
  const on = useApp((s) => s.settings.friendAlerts ?? true)
  const updateSettings = useApp((s) => s.updateSettings)
  if (!signedIn) return null
  const toggle = async (value: boolean) => {
    updateSettings({ friendAlerts: value })
    if (value && notificationsSupported && !(await enableFriendPush())) toast(t('Mitteilungen sind aus. Du kannst sie in den Einstellungen erlauben.', 'Notifications are off. You can allow them in Settings.'))
  }
  return (
    <Section title={t('Freunde', 'Friends')}>
      <ListRow
        icon={Users}
        iconColor="primary"
        title={t('Benachrichtigungen von Freunden', 'Notifications from friends')}
        subtitle={t('Wenn deine Freunde trinken oder ihr Ziel schaffen', 'When your friends drink or reach their goal')}
        toggle={{ value: on, onValueChange: (value) => void toggle(value) }}
      />
    </Section>
  )
}

function AccountSection() {
  const { signedIn, email } = useSession()
  return (
    <Section title={t('Konto und Sync', 'Account and sync')}>
      <ListRow
        icon={UserRound}
        iconColor="primary"
        title={t('Konto', 'Account')}
        subtitle={signedIn ? (email ?? t('Angemeldet', 'Signed in')) : t('Optional: deine Schlucke auf allen Geräten', 'Optional: your sips on every device')}
        onPress={() => router.push('/account')}
      />
      {signedIn && <SyncRow />}
      <ListRow
        icon={Watch}
        iconColor="waterDeep"
        title={t('Uhr verbinden', 'Connect watch')}
        subtitle={t('Code von deiner Wear OS Uhr eingeben', 'Enter the code from your Wear OS watch')}
        onPress={() => router.push('/connect-watch')}
      />
    </Section>
  )
}

/** Support chat, feedback and the store page. Hidden on self-hosted servers without the support chat. */
function HelpSection() {
  const available = useSupport((s) => s.available)
  useEffect(() => void checkSupport(), [])
  if (!available && !canOpenStorePage) return null
  return (
    <Section title={t('Hilfe und Feedback', 'Help and feedback')} footer={available ? t('Wir sind ein kleines Team und lesen alles selbst.', "We're a small team and read everything ourselves.") : undefined}>
      {available && (
        <ListRow icon={MessageCircle} iconColor="waterDeep" title={t('Schreib uns', 'Message us')} subtitle={t('Chat mit dem Bunny Sip Team', 'Chat with the Bunny Sip team')} onPress={() => router.push('/support')} />
      )}
      {available && (
        <ListRow icon={Lightbulb} iconColor="mint" title={t('Feedback geben', 'Give feedback')} subtitle={t('Idee, Problem oder Lob', 'Idea, problem or praise')} onPress={() => router.push('/feedback')} />
      )}
      {canOpenStorePage && (
        <ListRow icon={Star} iconColor="carrot" title={t('Bunny Sip bewerten', 'Rate Bunny Sip')} subtitle={t('Im Play Store', 'On Google Play')} onPress={() => void openStorePage()} />
      )}
    </Section>
  )
}

function AppSection() {
  const haptics = usePrefs((s) => s.haptics)
  const setHaptics = usePrefs((s) => s.setHaptics)
  const { consent } = useAnalytics()
  const exportData = async () => {
    try {
      if (!(await exportCsv())) toast(t('Teilen ist auf diesem Gerät nicht möglich.', 'Sharing is not available on this device.'))
    } catch {
      toast.error(t('Export hat nicht geklappt.', "The export didn't work."))
    }
  }
  return (
    <Section title={t('App', 'App')}>
      {canSelfUpdate && <UpdateRow />}
      <ListRow
        icon={Vibrate}
        iconColor="mutedForeground"
        title={t('Haptik', 'Haptics')}
        subtitle={t('Sanftes Vibrieren beim Eintragen', 'Gentle vibration when you log')}
        toggle={{ value: haptics, onValueChange: setHaptics }}
      />
      {analyticsAvailable && (
        <ListRow
          icon={ChartNoAxesColumn}
          iconColor="primary"
          title={t('Nutzungsdaten teilen', 'Share usage data')}
          subtitle={t('Hilft uns, Bunny Sip besser zu machen', 'Helps us make Bunny Sip better')}
          toggle={{ value: consent === true, onValueChange: (value) => void setConsent(value) }}
        />
      )}
      {Platform.OS === 'android' && (
        <ListRow
          icon={LayoutGrid}
          iconColor="primary"
          title={t('Widget hinzufügen', 'Add widget')}
          subtitle={t('Dein Tagesziel auf dem Startbildschirm', 'Your daily goal on the home screen')}
          onPress={() => void addWidget()}
        />
      )}
      <ListRow
        icon={FileSpreadsheet}
        iconColor="mint"
        title={t('Daten exportieren', 'Export data')}
        subtitle={t('Alle Einträge als CSV-Tabelle', 'All entries as a CSV spreadsheet')}
        onPress={() => void exportData()}
      />
    </Section>
  )
}

/** App update card: current release, check, install with progress (Android release builds only). */
function UpdateRow() {
  const { release, checking, checked } = useUpdate()
  const progress = useUpdateProgress(apkUpdater)
  const loading = progress?.phase === 'downloading'
  const subtitle =
    loading
      ? t(`Wird geladen … ${progress.percent ?? 0} %`, `Downloading … ${progress.percent ?? 0} %`)
      : release
        ? t(`Version ${release.tag} ist bereit`, `Version ${release.tag} is ready`)
        : checked
          ? t('Du hast die neueste Version', "You're up to date")
          : t(`Version ${currentRelease}`, `Version ${currentRelease}`)
  return (
    <ListRow
      icon={Download}
      iconColor="waterDeep"
      title={t('App-Update', 'App update')}
      subtitle={subtitle}
      trailing={
        release ? (
          <Button size="sm" loading={loading} onPress={() => void (progress ? apkUpdater.proceed() : apkUpdater.download(release))}>
            {t('Installieren', 'Install')}
          </Button>
        ) : (
          <Button variant="secondary" size="sm" loading={checking} onPress={() => void checkForUpdate()}>
            {t('Prüfen', 'Check')}
          </Button>
        )
      }
    />
  )
}

const LICENCES = [
  ['React Native, Expo, Expo Router', 'MIT'],
  ['React Native Reanimated, Gesture Handler, Screens, SVG', 'MIT'],
  ['React Native Skia', 'MIT'],
  ['expo-in-app-updates', 'MIT'],
  ['Zustand, sonner-native, Uniwind, Tailwind CSS', 'MIT'],
  ['Lucide Icons', 'ISC'],
  ['Nunito, Fredoka', 'SIL Open Font License 1.1'],
  ['Hono, Better Auth', 'MIT'],
]

function AboutSection() {
  const focused = useIsFocused()
  const [licences, setLicences] = useState(false)
  const version = [Constants.expoConfig?.version, currentRelease && `(${currentRelease})`].filter(Boolean).join(' ')
  return (
    <>
      <Section title={t('Über', 'About')}>
        <ListRow icon={Info} iconColor="mutedForeground" title="Bunny Sip" trailing={<Text className="text-muted-foreground">{version}</Text>} />
        <ListRow icon={ScrollText} iconColor="mutedForeground" title={t('Lizenzen', 'Licences')} onPress={() => setLicences(true)} />
        <ListRow icon={ShieldCheck} iconColor="mutedForeground" title={t('Datenschutz', 'Privacy')} onPress={() => void Linking.openURL(PRIVACY_URL)} />
        <ListRow icon={FileText} iconColor="mutedForeground" title={t('Nutzungsbedingungen', 'Terms')} onPress={() => void Linking.openURL(TERMS_URL)} />
        <ListRow icon={Landmark} iconColor="mutedForeground" title={t('Impressum', 'Imprint')} onPress={() => void Linking.openURL(IMPRINT_URL)} />
      </Section>
      <View className="items-center gap-1 pt-2">
        <Bunny mood="happy" size={88} decorative paused={!focused} />
        <Text variant="caption" className="text-center">
          {t('Mit Liebe und Karotten gemacht 🥕', 'Made with love and carrots 🥕')}
        </Text>
      </View>
      <Sheet open={licences} onOpenChange={setLicences} title={t('Lizenzen', 'Licences')} closeLabel={t('Schließen', 'Close')}>
        <Text className="text-muted-foreground">
          {t(
            'Bunny Sip steht auf den Schultern dieser Open-Source-Projekte. Der Hase ist eigene Kunst.',
            'Bunny Sip stands on the shoulders of these open source projects. The bunny is original artwork.',
          )}
        </Text>
        {LICENCES.map(([name, licence]) => (
          <View key={name} className="gap-0.5">
            <Text className="font-sans-semibold">{name}</Text>
            <Text variant="caption">{licence}</Text>
          </View>
        ))}
      </Sheet>
    </>
  )
}
