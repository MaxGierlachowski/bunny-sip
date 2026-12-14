import { router } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { todayShare } from '@shared/index.ts'
import { PressableScale, ProgressBar, Text } from '@/components/ui'
import { BunnyThumb } from '@/features/burrow/bunny-thumb'
import { useAuth } from '@/lib/auth'
import { t } from '@/lib/lang'
import { firstName } from './compare'
import { useFriends, useFriendsRefresh } from './data'
import { SectionTitle } from './parts'

/** "Freunde heute" on the Today screen: each friend's bunny and how much of today's goal they have. Nothing without friends. */
export function FriendsToday({ todayKey }: { todayKey: string }) {
  useFriendsRefresh()
  const signedIn = useAuth((s) => !!s.token)
  const friends = useFriends((s) => s.data?.friends)
  if (!signedIn || !friends?.length) return null

  return (
    <View className="gap-2">
      <SectionTitle>{t('Freunde heute', 'Friends today')}</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5" contentContainerClassName="gap-3 px-5 py-1">
        {friends.map((friend) => {
          const share = todayShare(friend.status, todayKey)
          return (
            <PressableScale
              key={friend.id}
              haptic="select"
              accessibilityLabel={t(`${friend.name}: ${Math.round(share * 100)} Prozent vom Tagesziel`, `${friend.name}: ${Math.round(share * 100)} percent of the daily goal`)}
              onPress={() => router.navigate('/friends')}
              className="w-20 items-center gap-1.5 rounded-card bg-card py-2.5 shadow-soft dark:border dark:border-border dark:shadow-none"
            >
              <BunnyThumb outfit={friend.outfit} fur={friend.fur} buddy={friend.buddy} size={48} />
              <Text variant="caption" numberOfLines={1} className="px-1 text-foreground">
                {firstName(friend.name)}
              </Text>
              <ProgressBar value={share} color={share >= 1 ? 'mint' : 'water'} className="h-1.5 w-12" />
            </PressableScale>
          )
        })}
      </ScrollView>
    </View>
  )
}
