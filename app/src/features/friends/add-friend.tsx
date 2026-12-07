import { Search, UserPlus } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import type { FriendRelation, FriendSearchResponse, PublicProfile } from '@shared/index.ts'
import { Button, Card, Input, Text } from '@/components/ui'
import { errorText } from '@/features/sync/AccountScreen'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { acceptRequest, searchFriend, sendRequest } from './data'
import { Person } from './friend-list'
import { SectionTitle } from './parts'

/** Search by exact e-mail address and send, accept or show the request. */
export function AddFriend() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [searching, setSearching] = useState(false)
  const [result, setResult] = useState<FriendSearchResponse | null>(null)

  const search = async () => {
    setResult(null)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError(t('Bitte gib eine gültige E-Mail ein.', 'Please enter a valid email.'))
    setError(undefined)
    setSearching(true)
    try {
      setResult(await searchFriend(email))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setSearching(false)
    }
  }

  return (
    <View className="gap-3">
      <SectionTitle>{t('Freund hinzufügen', 'Add a friend')}</SectionTitle>
      <Input
        label={t('E-Mail-Adresse', 'Email address')}
        value={email}
        onChangeText={setEmail}
        error={error}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        returnKeyType="search"
        onSubmitEditing={() => void search()}
      />
      <Button variant="secondary" icon={Search} loading={searching} onPress={() => void search()}>
        {t('Suchen', 'Search')}
      </Button>
      {result &&
        (result.user ? (
          <Card className="gap-3 p-4">
            <Person profile={result.user} />
            <RelationAction user={result.user} relation={result.relation} onChange={(relation) => setResult({ ...result, relation })} />
          </Card>
        ) : (
          <Text accessibilityRole="alert" className="text-center text-muted-foreground">
            {t('Niemand mit dieser Adresse gefunden. Stimmt die Schreibweise?', 'Nobody with this address yet. Is it spelled right?')}
          </Text>
        ))}
    </View>
  )
}

function RelationAction({ user, relation, onChange }: { user: PublicProfile; relation: FriendRelation; onChange: (r: FriendRelation) => void }) {
  const [busy, setBusy] = useState(false)
  const act = async (work: () => Promise<FriendRelation>, message: string) => {
    setBusy(true)
    try {
      onChange(await work())
      haptic.success()
      toast(message)
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  switch (relation) {
    case 'none':
      return (
        <Button
          icon={UserPlus}
          loading={busy}
          onPress={() => void act(async () => (await sendRequest(user.id)).relation, t(`Deine Anfrage an ${user.name} ist unterwegs`, `Request sent to ${user.name}`))}
        >
          {t('Anfrage senden', 'Send request')}
        </Button>
      )
    case 'outgoing':
      return (
        <Button variant="secondary" disabled>
          {t('Anfrage gesendet', 'Request sent')}
        </Button>
      )
    case 'incoming':
      return (
        <Button
          loading={busy}
          onPress={() =>
            void act(async () => {
              await acceptRequest(user.id)
              return 'friends'
            }, t(`Du und ${user.name} seid jetzt Freunde!`, `You and ${user.name} are friends now!`))
          }
        >
          {t('Annehmen', 'Accept')}
        </Button>
      )
    case 'friends':
      return <Text className="text-center text-muted-foreground">{t('Ihr seid schon Freunde 💕', 'You are already friends 💕')}</Text>
    case 'self':
      return <Text className="text-center text-muted-foreground">{t('Das bist du selbst 🐰', 'That is you 🐰')}</Text>
  }
}
