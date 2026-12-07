import { router, useLocalSearchParams } from 'expo-router'
import { ShieldAlert, Watch } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { Bunny } from '@/components/bunny/Bunny'
import { Button, Card, EmptyState, Icon, Input, Text } from '@/components/ui'
import { Screen } from '@/features/settings/parts'
import { ApiError } from '@/lib/api'
import { approveWatch, normalizeUserCode, useSession } from '@/lib/auth'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import { errorText } from './AccountScreen'

/** "XQ6HLV8W" -> "XQ6H-LV8W", the way the watch shows it. */
const formatCode = (code: string) => (code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code)

function watchError(e: unknown) {
  const code = e instanceof ApiError ? e.code : undefined
  if (code === 'invalid_request' || code === 'invalid_grant') return t('Dieser Code passt nicht. Prüfe ihn auf der Uhr.', "This code doesn't match. Check it on the watch.")
  if (code === 'expired_token') return t('Der Code ist abgelaufen. Hol dir auf der Uhr einen neuen.', 'The code has expired. Get a new one on the watch.')
  if (code === 'approved' || code === 'denied') return t('Dieser Code wurde schon benutzt.', 'This code was already used.')
  return errorText(e)
}

/**
 * Connect a Wear OS watch (device authorization, PLAN 2.2): enter the 8 character code shown on the watch.
 * Also opened by bunnysip://connect-watch?user_code=XXXXXXXX, which fills the code in. Anyone can send such a link
 * with the code of *their* watch, so a linked code gets a warning and is only approved by an explicit tap.
 */
export function ConnectWatchScreen() {
  const { signedIn } = useSession()
  const params = useLocalSearchParams<{ user_code?: string }>()
  const [code, setCode] = useState(() => normalizeUserCode(params.user_code ?? ''))
  const fromLink = !!params.user_code
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const connect = async () => {
    setBusy(true)
    setError(undefined)
    try {
      await approveWatch(code)
      haptic.success()
      setDone(true)
    } catch (e) {
      haptic.error()
      setError(watchError(e))
    } finally {
      setBusy(false)
    }
  }

  if (!signedIn) {
    return (
      <Screen back title={t('Uhr verbinden', 'Connect watch')}>
        <Card>
          <EmptyState
            title={t('Melde dich zuerst an', 'Sign in first')}
            message={t('Deine Uhr synchronisiert über dein Konto. Danach kannst du sie hier verbinden.', 'Your watch syncs through your account. Sign in, then connect it here.')}
            actionLabel={t('Zum Konto', 'Go to account')}
            onAction={() => router.push('/account')}
          />
        </Card>
      </Screen>
    )
  }

  if (done) {
    return (
      <Screen back title={t('Uhr verbinden', 'Connect watch')}>
        <Card className="items-center gap-3 py-8">
          <Bunny mood="celebrating" size={140} decorative />
          <Text variant="title" className="text-center">
            {t('Verbunden!', 'Connected!')}
          </Text>
          <Text className="text-center text-muted-foreground">
            {t('Deine Uhr ist jetzt angemeldet und synchronisiert deine Schlucke selbst.', 'Your watch is signed in now and syncs your sips on its own.')}
          </Text>
        </Card>
        <Button onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>{t('Fertig', 'Done')}</Button>
      </Screen>
    )
  }

  const steps = [
    t('Öffne Bunny Sip auf deiner Uhr.', 'Open Bunny Sip on your watch.'),
    t('Tippe auf „Anmelden“. Die Uhr zeigt einen Code mit 8 Zeichen.', 'Tap "Sign in". The watch shows an 8 character code.'),
    t('Gib den Code hier ein. Fertig!', "Enter the code here. That's it!"),
  ]

  return (
    <Screen back title={t('Uhr verbinden', 'Connect watch')}>
      <Card className="gap-4">
        <View className="flex-row items-center gap-3">
          <View className="size-12 items-center justify-center rounded-chip bg-secondary">
            <Icon as={Watch} color="waterDeep" size={26} />
          </View>
          <Text variant="headline" className="flex-1">
            {t('So geht’s', 'How it works')}
          </Text>
        </View>
        {steps.map((step, i) => (
          <View key={step} className="flex-row gap-3">
            <View className="size-7 items-center justify-center rounded-full bg-primary">
              <Text variant="label" className="text-[14px] text-primary-foreground">
                {i + 1}
              </Text>
            </View>
            <Text className="flex-1">{step}</Text>
          </View>
        ))}
      </Card>
      <View className="gap-4">
        {fromLink && (
          <View accessible accessibilityRole="alert" className="flex-row gap-3 rounded-card border-2 border-carrot/60 bg-carrot/15 p-4">
            <Icon as={ShieldAlert} color="foreground" size={24} />
            <Text className="flex-1">
              {t(
                'Bestätige nur einen Code, der gerade auf deiner eigenen Uhr steht. Hat dir jemand diesen Link geschickt, verbinde nicht.',
                'Only approve a code that is shown on your own watch right now. If someone sent you this link, do not connect.',
              )}
            </Text>
          </View>
        )}
        <Input
          label={t('Code von der Uhr', 'Code from the watch')}
          value={formatCode(code)}
          onChangeText={(text) => {
            setCode(normalizeUserCode(text))
            setError(undefined)
          }}
          error={error}
          placeholder="XXXX-XXXX"
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          maxLength={9}
          returnKeyType="done"
          onSubmitEditing={() => code.length === 8 && void connect()}
          className="text-center font-display text-[30px] leading-[36px] tracking-[4px]"
        />
        <Button icon={Watch} loading={busy} disabled={code.length !== 8} onPress={() => void connect()}>
          {t('Uhr verbinden', 'Connect watch')}
        </Button>
      </View>
    </Screen>
  )
}
