import { useState } from 'react'
import { View } from 'react-native'
import { PATH_DAYS, type Friend, type FriendStatus, type Settings } from '@shared/index.ts'
import { Card, ProgressBar, Text, ToggleGroup } from '@/components/ui'
import { useBuddy } from '@/features/burrow/buddy'
import { BunnyThumb } from '@/features/burrow/bunny-thumb'
import { t } from '@/lib/lang'
import { rank, todayMl, weekWalked, type CompareMode, type Ranked } from './compare'
import { goalCount, SectionTitle, volumeOfGoal } from './parts'

/** Heute / Woche: the user and all friends ranked by how much of the day or the week's trail they have done. */
export function CompareList({ me, settings, friends }: { me: FriendStatus; settings: Settings; friends: Friend[] }) {
  const [mode, setMode] = useState<CompareMode>('day')
  const buddy = useBuddy()
  const rows = rank({ id: 'me', name: t('Du', 'You'), fur: settings.fur ?? null, outfit: settings.outfit, buddy, status: me }, friends, mode)
  const numbers = (row: Ranked) => {
    if (!row.status) return t('Noch nicht synchronisiert', 'Not synced yet')
    if (mode === 'week') return t(`${goalCount(weekWalked(row.status, me.weekKey))} von ${PATH_DAYS} Tageszielen`, `${goalCount(weekWalked(row.status, me.weekKey))} of ${PATH_DAYS} daily goals`)
    return volumeOfGoal(todayMl(row.status, me.dayKey), row.status.goalMl, settings.units)
  }

  return (
    <View className="gap-3">
      <SectionTitle>{t('Vergleich', 'Compare')}</SectionTitle>
      <ToggleGroup
        stretch
        accessibilityLabel={t('Zeitraum', 'Period')}
        value={mode}
        onValueChange={setMode}
        options={[
          { value: 'day', label: t('Heute', 'Today') },
          { value: 'week', label: t('Woche', 'Week') },
        ]}
      />
      <Card className="gap-4">
        {rows.map((row, i) => (
          <View key={row.id} accessible accessibilityLabel={`${i + 1}. ${row.name}: ${numbers(row)}`} className="flex-row items-center gap-3">
            <Text variant="label" className="w-5 text-center text-muted-foreground">
              {i + 1}
            </Text>
            <BunnyThumb outfit={row.outfit} fur={row.fur} buddy={row.buddy} size={44} />
            <View className="flex-1 gap-1.5">
              <View className="flex-row items-baseline justify-between gap-2">
                <Text variant="label" numberOfLines={1} className={row.me ? 'flex-shrink font-sans-extrabold' : 'flex-shrink'}>
                  {row.name}
                </Text>
                <Text variant="caption" numberOfLines={1}>
                  {numbers(row)}
                </Text>
              </View>
              <ProgressBar value={row.share} color={row.share >= 1 ? 'mint' : 'water'} className="h-2.5" />
            </View>
          </View>
        ))}
      </Card>
    </View>
  )
}
