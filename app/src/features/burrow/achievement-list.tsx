import { Lock, Trophy } from 'lucide-react-native'
import { Fragment } from 'react'
import { View } from 'react-native'
import { achievementById, type AchievementProgress } from '@shared/index.ts'
import { Card, Icon, ProgressBar, Separator, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'
import { achievementDescription, achievementTitle, outfitName } from './outfits'

/** Every milestone with its progress and the outfit it unlocks. */
export function AchievementList({ progress }: { progress: AchievementProgress[] }) {
  return (
    <Card className="gap-0 p-0">
      {progress.map((p, i) => {
        const a = achievementById(p.id)
        if (!a) return null
        const status = p.unlocked ? t('geschafft', 'done') : `${p.value} / ${p.target}`
        return (
          <Fragment key={p.id}>
            {i > 0 && <Separator className="ml-[72px]" />}
            <View
              accessible
              accessibilityLabel={`${achievementTitle(a)}. ${achievementDescription(a)}. ${status}. ${t('Outfit', 'Outfit')}: ${outfitName(a.outfit)}`}
              className="flex-row items-center gap-3 px-4 py-3.5"
            >
              <View className={cn('size-11 items-center justify-center rounded-full', p.unlocked ? 'bg-mint/20' : 'bg-muted')}>
                <Icon as={p.unlocked ? Trophy : Lock} size={20} color={p.unlocked ? 'mint' : 'mutedForeground'} />
              </View>
              <View className="flex-1 gap-1">
                <View className="flex-row flex-wrap items-baseline justify-between gap-x-2">
                  <Text variant="body" className="font-sans-bold">
                    {achievementTitle(a)}
                  </Text>
                  <Text variant="caption" style={{ fontVariant: ['tabular-nums'] }}>
                    {status}
                  </Text>
                </View>
                <Text variant="caption">
                  {achievementDescription(a)} · {outfitName(a.outfit)}
                </Text>
                {!p.unlocked && <ProgressBar value={p.value / p.target} color="carrot" className="mt-1 h-2" />}
              </View>
            </View>
          </Fragment>
        )
      })}
    </Card>
  )
}
