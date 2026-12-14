import { Flame } from 'lucide-react-native'
import { View } from 'react-native'
import type { Friend, FriendRequest, Gift } from '@shared/index.ts'
import { Button, Card, Icon, PressableScale, Text } from '@/components/ui'
import { BunnyThumb } from '@/features/burrow/bunny-thumb'
import { formatWhen } from '@/features/settings/parts'
import { t } from '@/lib/lang'
import { CoinAmount, daysLabel, SectionTitle } from './parts'

/** Friend cards: bunny, names, coins and streak. Tapping one opens their sheet. */
export function FriendList({ friends, onOpen }: { friends: Friend[]; onOpen: (id: string) => void }) {
  return (
    <View className="gap-3">
      <SectionTitle>{t('Deine Freunde', 'Your friends')}</SectionTitle>
      {friends.map((friend) => {
        const streak = friend.status?.streakDays ?? 0
        return (
          <PressableScale
            key={friend.id}
            haptic="select"
            accessibilityLabel={t(
              `${friend.name} mit ${friend.bunnyName}, ${friend.balance} Münzen, Serie ${daysLabel(streak)}`,
              `${friend.name} with ${friend.bunnyName}, ${friend.balance} coins, streak ${daysLabel(streak)}`,
            )}
            onPress={() => onOpen(friend.id)}
          >
            <Card className="flex-row items-center gap-3 p-4">
              <BunnyThumb outfit={friend.outfit} fur={friend.fur} buddy={friend.buddy} size={56} />
              <View className="flex-1 gap-0.5">
                <Text variant="label" numberOfLines={1}>
                  {friend.name}
                </Text>
                <Text variant="caption" numberOfLines={1}>
                  {friend.bunnyName}
                </Text>
              </View>
              <View className="items-end gap-1">
                <CoinAmount amount={friend.balance} />
                <View className="flex-row items-center gap-1">
                  <Icon as={Flame} size={16} color="carrot" />
                  <Text variant="caption">{daysLabel(streak)}</Text>
                </View>
              </View>
            </Card>
          </PressableScale>
        )
      })}
    </View>
  )
}

type RequestActions = { busy: string | null; onAccept: (r: FriendRequest) => void; onDecline: (r: FriendRequest) => void; onCancel: (r: FriendRequest) => void }

/** Requests to the user (accept or decline) and the user's own open ones (take back). */
export function Requests({ incoming, outgoing, busy, onAccept, onDecline, onCancel }: { incoming: FriendRequest[]; outgoing: FriendRequest[] } & RequestActions) {
  if (!incoming.length && !outgoing.length) return null
  return (
    <View className="gap-3">
      <SectionTitle>{t('Anfragen', 'Requests')}</SectionTitle>
      {incoming.map((r) => (
        <Card key={r.id} className="gap-3 p-4">
          <Person profile={r} note={t('möchte mit dir befreundet sein', 'would like to be friends')} />
          <View className="flex-row gap-2">
            <Button size="sm" className="flex-1" loading={busy === r.id} onPress={() => onAccept(r)}>
              {t('Annehmen', 'Accept')}
            </Button>
            <Button size="sm" variant="outline" className="flex-1" disabled={busy === r.id} onPress={() => onDecline(r)}>
              {t('Ablehnen', 'Decline')}
            </Button>
          </View>
        </Card>
      ))}
      {outgoing.map((r) => (
        <Card key={r.id} className="flex-row items-center gap-3 p-4">
          <View className="flex-1">
            <Person profile={r} note={t('Wartet auf Antwort', 'Waiting for an answer')} />
          </View>
          <Button size="sm" variant="ghost" loading={busy === r.id} onPress={() => onCancel(r)} accessibilityLabel={t(`Anfrage an ${r.name} zurückziehen`, `Cancel request to ${r.name}`)}>
            {t('Zurückziehen', 'Cancel')}
          </Button>
        </Card>
      ))}
    </View>
  )
}

export function Person({ profile, note }: { profile: Pick<Friend, 'name' | 'bunnyName' | 'fur' | 'outfit' | 'buddy'>; note?: string }) {
  return (
    <View className="flex-row items-center gap-3">
      <BunnyThumb outfit={profile.outfit} fur={profile.fur} buddy={profile.buddy} size={52} />
      <View className="flex-1 gap-0.5">
        <Text variant="label" numberOfLines={1}>
          {profile.name}
        </Text>
        <Text variant="caption" numberOfLines={2}>
          {note ? `${profile.bunnyName} · ${note}` : profile.bunnyName}
        </Text>
      </View>
    </View>
  )
}

/** The latest coins sent and received. */
export function GiftList({ me, gifts, friends }: { me: string; gifts: Gift[]; friends: Friend[] }) {
  if (!gifts.length) return null
  const nameOf = (id: string) => friends.find((f) => f.id === id)?.name ?? t('Jemand', 'Someone')
  return (
    <View className="gap-3">
      <SectionTitle>{t('Geschenke', 'Gifts')}</SectionTitle>
      <Card className="gap-3">
        {gifts.slice(0, 5).map((gift) => {
          const received = gift.toId === me
          const text = received
            ? t(`${nameOf(gift.fromId)} hat dir ${gift.amount} Münzen geschenkt`, `${nameOf(gift.fromId)} gave you ${gift.amount} coins`)
            : t(`Du hast ${nameOf(gift.toId)} ${gift.amount} Münzen geschenkt`, `You gave ${nameOf(gift.toId)} ${gift.amount} coins`)
          return (
            <View key={gift.id} accessible className="flex-row items-center gap-3">
              <CoinAmount amount={received ? gift.amount : -gift.amount} />
              <View className="flex-1">
                <Text className="text-[15px] leading-[20px]">{text}</Text>
                <Text variant="caption">{formatWhen(gift.createdAt)}</Text>
              </View>
            </View>
          )
        })}
      </Card>
    </View>
  )
}
