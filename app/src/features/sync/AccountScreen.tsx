import { LogOut, Server, Trash2 } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { Bunny } from '@/components/bunny/Bunny'
import { Button, Card, Input, ListRow, Sheet, Text, ToggleGroup } from '@/components/ui'
import { Screen, Section } from '@/features/settings/parts'
import { ApiError } from '@/lib/api'
import { DEFAULT_SERVER_URL, deleteAccount, serverLocked, setServerUrl, signIn, signOut, signUp, useSession } from '@/lib/auth'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { SyncRow } from './SyncRow'

/** Account (PLAN 2.1.7): optional, local first. Sign up uploads everything on this device. */
export function AccountScreen() {
  const { signedIn } = useSession()
  return (
    <Screen back title={t('Konto', 'Account')}>
      {signedIn ? <SignedIn /> : <SignInForm />}
    </Screen>
  )
}

type Mode = 'signUp' | 'signIn'
type Errors = Partial<Record<'name' | 'email' | 'password' | 'form', string>>

/** Friendly text for a failed request. */
export function errorText(e: unknown): string {
  if (!(e instanceof ApiError)) return t('Etwas ist schiefgelaufen. Versuch es nochmal.', 'Something went wrong. Please try again.')
  if (e.code === 'INSECURE_URL')
    return t(
      'Die Server-Adresse muss mit https:// beginnen. Prüfe sie unter „Erweitert“.',
      'The server address has to start with https://. Check it under Advanced.',
    )
  switch (e.kind) {
    case 'offline':
      return serverLocked
        ? t('Keine Verbindung zum Server. Versuch es später nochmal.', "Can't reach the server. Please try again later.")
        : t('Keine Verbindung zum Server. Prüfe die Adresse unter „Erweitert“ oder versuch es später.', "Can't reach the server. Check the address under Advanced or try again later.")
    case 'config':
      return t('Bitte gib unter „Erweitert“ eine Server-Adresse ein.', 'Please enter a server address under Advanced.')
    case 'rateLimited':
      return t('Kurz durchatmen, dann nochmal versuchen.', 'Take a breath, then try again.')
    case 'unauthorized':
      return t('Bitte melde dich erneut an.', 'Please sign in again.')
    default:
      return e.message
  }
}

function SignInForm() {
  const { serverUrl } = useSession()
  const [mode, setMode] = useState<Mode>('signUp')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [server, setServer] = useState(serverUrl)
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const signingUp = mode === 'signUp'

  const submit = async () => {
    const next: Errors = {}
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = t('Bitte gib eine gültige E-Mail ein.', 'Please enter a valid email.')
    if (password.length < 8) next.password = t('Mindestens 8 Zeichen.', 'At least 8 characters.')
    setErrors(next)
    if (Object.keys(next).length) return
    setServerUrl(server)
    setBusy(true)
    try {
      await (signingUp ? signUp(email, password, name) : signIn(email, password))
      toast.success(
        signingUp ? t('Willkommen! Deine Schlucke werden jetzt gesichert.', 'Welcome! Your sips are backed up now.') : t('Schön, dass du da bist! Wir synchronisieren.', 'Welcome back! Syncing now.'),
      )
    } catch (e) {
      const code = e instanceof ApiError ? e.code : undefined
      if (code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' || code === 'USER_ALREADY_EXISTS')
        setErrors({ email: t('Diese E-Mail hat schon ein Konto. Melde dich an.', 'This email already has an account. Sign in instead.') })
      else if (code === 'INVALID_EMAIL_OR_PASSWORD') setErrors({ form: t('E-Mail oder Passwort stimmt nicht.', 'Email or password is not right.') })
      else setErrors({ form: errorText(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Card className="flex-row items-center gap-4">
        <Bunny mood="happy" size={72} decorative />
        <Text className="flex-1">
          {t(
            'Ein Konto ist freiwillig. Damit sind deine Schlucke sicher und auf Handy und Uhr gleich.',
            'An account is optional. It keeps your sips safe and the same on phone and watch.',
          )}
        </Text>
      </Card>
      <ToggleGroup
        stretch
        accessibilityLabel={t('Konto', 'Account')}
        value={mode}
        onValueChange={(m) => {
          setMode(m)
          setErrors({})
        }}
        options={[
          { value: 'signUp', label: t('Registrieren', 'Sign up') },
          { value: 'signIn', label: t('Anmelden', 'Sign in') },
        ]}
      />
      <View className="gap-4">
        {signingUp && <Input label={t('Name (optional)', 'Name (optional)')} value={name} onChangeText={setName} autoComplete="name" textContentType="name" />}
        <Input
          label={t('E-Mail', 'Email')}
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
        />
        <Input
          label={t('Passwort', 'Password')}
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          hint={signingUp ? t('Mindestens 8 Zeichen', 'At least 8 characters') : undefined}
          secureTextEntry
          autoCapitalize="none"
          autoComplete={signingUp ? 'new-password' : 'current-password'}
          textContentType={signingUp ? 'newPassword' : 'password'}
          onSubmitEditing={() => void submit()}
        />
        {errors.form && (
          <Text accessibilityRole="alert" className="text-destructive">
            {errors.form}
          </Text>
        )}
        <Button loading={busy} onPress={() => void submit()}>
          {signingUp ? t('Konto erstellen', 'Create account') : t('Anmelden', 'Sign in')}
        </Button>
      </View>
      {!serverLocked && (
        <Section title={t('Erweitert', 'Advanced')}>
          <View className="px-4 py-4">
            <Input
              label={t('Server-Adresse', 'Server address')}
              value={server}
              onChangeText={setServer}
              onBlur={() => setServerUrl(server)}
              placeholder="https://bunny.example.com"
              hint={DEFAULT_SERVER_URL ? t(`Standard: ${DEFAULT_SERVER_URL}`, `Default: ${DEFAULT_SERVER_URL}`) : undefined}
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
        </Section>
      )}
    </>
  )
}

function SignedIn() {
  const { email, serverUrl } = useSession()
  const [confirm, setConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const remove = async () => {
    setDeleting(true)
    try {
      await deleteAccount()
      setConfirm(false)
      toast(t('Dein Konto ist gelöscht. Deine Daten auf diesem Gerät bleiben.', 'Your account is deleted. The data on this device stays.'))
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <Card className="items-center gap-2">
        <Bunny mood="celebrating" size={96} decorative />
        <Text variant="caption">{t('Angemeldet als', 'Signed in as')}</Text>
        <Text variant="headline" className="text-center">
          {email}
        </Text>
      </Card>
      <Section title={t('Sync', 'Sync')}>
        <SyncRow />
        <ListRow icon={Server} iconColor="mutedForeground" title={t('Server', 'Server')} subtitle={serverUrl} />
      </Section>
      <View className="gap-2">
        <Button variant="secondary" icon={LogOut} onPress={() => void signOut()}>
          {t('Abmelden', 'Sign out')}
        </Button>
        <Text variant="caption" className="text-center">
          {t('Deine Daten bleiben auf diesem Gerät.', 'Your data stays on this device.')}
        </Text>
      </View>
      <Button variant="destructive" icon={Trash2} onPress={() => setConfirm(true)}>
        {t('Konto löschen', 'Delete account')}
      </Button>
      <Sheet
        open={confirm}
        onOpenChange={setConfirm}
        title={t('Konto löschen?', 'Delete account?')}
        description={t(
          'Dein Konto und alle Daten auf dem Server werden endgültig gelöscht, auch verbundene Uhren. Was auf diesem Gerät ist, bleibt.',
          'Your account and all data on the server are deleted for good, including connected watches. Everything on this device stays.',
        )}
        closeLabel={t('Abbrechen', 'Cancel')}
        footer={
          <View className="gap-2">
            <Button variant="destructive" icon={Trash2} loading={deleting} onPress={() => void remove()}>
              {t('Endgültig löschen', 'Delete for good')}
            </Button>
            <Button variant="outline" onPress={() => setConfirm(false)}>
              {t('Abbrechen', 'Cancel')}
            </Button>
          </View>
        }
      >
        <View />
      </Sheet>
    </>
  )
}
