import { router } from 'expo-router'
import { BellRing } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { friendStatus, type FriendRequest } from '@shared/index.ts'
import { Bunny } from '@/components/bunny/Bunny'
import { Button, Card, Icon, ScreenScroll, Text } from '@/components/ui'
import { openSystemSettings, useNotificationPermission } from '@/features/reminders'
import { errorText } from '@/features/sync/AccountScreen'
import { useNow } from '@/features/today/use-now'
import { useSession } from '@/lib/auth'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { useApp } from '@/store'
import { AddFriend } from './add-friend'
import { CompareList } from './compare-list'
import { acceptRequest, declineRequest, refreshFriends, removeFriend, useFriends, useFriendsRefresh } from './data'
import { FriendList, GiftList, Requests } from './friend-list'
import { FriendSheet } from './friend-sheet'
import { enableFriendPush } from './push'

/** Friends tab: requests, today and this week side by side, friend cards, adding friends and the latest gifts. */
export function FriendsScreen() {
  const { signedIn } = useSession()
  return (
    <ScreenScroll contentContainerClassName="gap-6 px-5">
      <Text variant="display">{t('Freunde', 'Friends')}</Text>
      {signedIn ? <Friends /> : <SignedOut />}
    </ScreenScroll>
  )
}

function SignedOut() {
  return (
    <Card className="items-center gap-3 py-8">
      <Bunny mood="happy" size={112} decorative />
      <Text variant="headline" accessibilityRole="header" className="text-center text-[19px] leading-[24px]">
        {t('Zusammen trinkt es sich schöner', 'Sipping is sweeter together')}
      </Text>
      <Text className="text-center text-muted-foreground">
        {t(
          'Melde dich an, dann kannst du Freunde finden, eure Tage vergleichen und euch Münzen schenken.',
          'Sign in to find friends, compare your days and send each other coins.',
        )}
      </Text>
      <Button className="mt-2 self-stretch" onPress={() => router.push('/account')}>
        {t('Zum Konto', 'Go to account')}
      </Button>
    </Card>
  )
}

function Friends() {
  useFriendsRefresh()
  const now = useNow()
  const data = useFriends((s) => s.data)
  const failed = useFriends((s) => s.failed)
  const entries = useApp((s) => s.entries)
  const settings = useApp((s) => s.settings)
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const me = useMemo(() => friendStatus(entries, settings, now), [entries, settings, now])

  if (!data) {
    return failed ? (
      <View className="items-center gap-3 py-6">
        <Text className="text-center text-muted-foreground">{t('Deine Freunde sind gerade nicht erreichbar.', "Your friends can't be reached right now.")}</Text>
        <Button variant="secondary" onPress={() => void refreshFriends(true)}>
          {t('Nochmal versuchen', 'Try again')}
        </Button>
      </View>
    ) : (
      <View className="py-8">
        <ActivityIndicator accessibilityLabel={t('Lädt', 'Loading')} />
      </View>
    )
  }

  const answer = async (request: FriendRequest, work: (id: string) => Promise<unknown>, message?: string) => {
    setBusy(request.id)
    try {
      await work(request.id)
      if (message) toast(message)
    } catch (e) {
      toast.error(errorText(e))
    } finally {
      setBusy(null)
    }
  }
  const friend = data.friends.find((f) => f.id === open)

  return (
    <>
      <Requests
        incoming={data.incoming}
        outgoing={data.outgoing}
        busy={busy}
        onAccept={(r) => void answer(r, acceptRequest, t(`Du und ${r.name} seid jetzt Freunde!`, `You and ${r.name} are friends now!`))}
        onDecline={(r) => void answer(r, declineRequest)}
        onCancel={(r) => void answer(r, removeFriend)}
      />
      {data.friends.length ? (
        <>
          <CompareList me={me} settings={settings} friends={data.friends} />
          <FriendList friends={data.friends} onOpen={setOpen} />
        </>
      ) : (
        <Card className="items-center gap-2">
          <Bunny mood="sleepy" size={88} decorative />
          <Text variant="headline" className="text-center">
            {t('Noch keine Freunde hier', 'No friends here yet')}
          </Text>
          <Text className="text-center text-muted-foreground">
            {t(
              'Lade jemanden ein, mit dem du gemeinsam trinken möchtest. Suche einfach nach der E-Mail-Adresse.',
              'Invite someone to sip along with you. Just search for their email address.',
            )}
          </Text>
        </Card>
      )}
      <AddFriend />
      <PushHint />
      <GiftList me={data.me} gifts={data.gifts} friends={data.friends} />
      {friend && <FriendSheet friend={friend} me={me} units={settings.units} onClose={() => setOpen(null)} />}
    </>
  )
}

/** Friend pushes need the notification permission: ask for it here, where it makes sense. */
function PushHint() {
  const permission = useNotificationPermission()
  if (permission !== 'undetermined' && permission !== 'denied') return null
  const allow = async () => {
    if (!(await enableFriendPush())) toast(t('Mitteilungen sind aus. Du kannst sie in den Einstellungen erlauben.', 'Notifications are off. You can allow them in Settings.'))
  }
  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-3">
        <View className="size-10 items-center justify-center rounded-chip bg-secondary">
          <Icon as={BellRing} color="primary" size={22} />
        </View>
        <Text variant="headline" className="flex-1">
          {t('Neuigkeiten von Freunden', 'News from friends')}
        </Text>
      </View>
      <Text className="text-muted-foreground">
        {t(
          'Erlaube Mitteilungen, dann erfährst du, wenn deine Freunde trinken, ihr Ziel schaffen oder dich anstupsen.',
          'Allow notifications to hear when your friends drink, reach their goal or nudge you.',
        )}
      </Text>
      {permission === 'denied' ? (
        <Button variant="outline" size="sm" onPress={() => void openSystemSettings()}>
          {t('Mitteilungseinstellungen öffnen', 'Open notification settings')}
        </Button>
      ) : (
        <Button variant="secondary" size="sm" onPress={() => void allow()}>
          {t('Mitteilungen erlauben', 'Allow notifications')}
        </Button>
      )}
    </Card>
  )
}
