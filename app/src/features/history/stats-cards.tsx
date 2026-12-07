import { Carrot, Droplets, Heart, Target, type LucideIcon } from 'lucide-react-native'
import { View } from 'react-native'
import { averagePerDay, favouriteDrink, goalHitRate, MAX_FREEZES, streak, type DrinkEntry, type Settings } from '@shared/index.ts'
import { Card, Icon, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import type { ColorName } from '@/theme/colors'
import { drinkIcon } from '@/features/today/drink-icons'
import { drinkName, volumeLabel } from '@/features/today/format'

/** Streak (with carrot jokers), average, goal rate and favourite drink. */
export function StatsCards({ entries, settings, now }: { entries: DrinkEntry[]; settings: Settings; now: Date }) {
  const s = streak(entries, settings, now)
  const favourite = favouriteDrink(entries)
  const rate = Math.round(goalHitRate(entries, settings) * 100)

  return (
    <View className="gap-3">
      <StreakCard current={s.current} best={s.best} freezes={s.freezesAvailable} />
      <View className="flex-row flex-wrap gap-3">
        <Stat icon={Droplets} color="waterDeep" label={t('Ø pro Tag', 'Avg a day')} value={volumeLabel(averagePerDay(entries, settings.dayStart), settings.units)} />
        <Stat icon={Target} color="mint" label={t('Zielquote', 'Goal rate')} value={`${rate} %`} />
        <Stat
          icon={favourite ? drinkIcon(favourite) : Heart}
          color="primary"
          label={t('Liebling', 'Favourite')}
          value={favourite ? drinkName(favourite) : '–'}
        />
      </View>
    </View>
  )
}

function StreakCard({ current, best, freezes }: { current: number; best: number; freezes: number }) {
  const days = (n: number) => (n === 1 ? t('1 Tag', '1 day') : t(`${n} Tage`, `${n} days`))
  const jokers = freezes === 1 ? t('1 Karotten-Joker', '1 carrot joker') : t(`${freezes} Karotten-Joker`, `${freezes} carrot jokers`)
  return (
    <Card
      accessible
      accessibilityLabel={t(
        `Aktuelle Serie ${days(current)}, Rekord ${days(best)}, ${jokers}.`,
        `Current streak ${days(current)}, best ${days(best)}, ${jokers}.`,
      )}
      className="flex-row flex-wrap items-center gap-4"
    >
      <View className="size-14 items-center justify-center rounded-full bg-carrot/20">
        <Icon as={Carrot} size={30} color="carrot" />
      </View>
      <View className="min-w-[140px] flex-1 gap-0.5">
        <Text variant="caption">{t('Aktuelle Serie', 'Current streak')}</Text>
        <Text variant="number" className="text-[30px] leading-[36px]">
          {days(current)}
        </Text>
        <Text variant="caption">{t(`Rekord: ${days(best)}`, `Best: ${days(best)}`)}</Text>
      </View>
      <View className="basis-full gap-1.5 rounded-chip bg-muted px-3 py-2.5">
        <View className="flex-row items-center gap-1.5">
          {Array.from({ length: MAX_FREEZES }, (_, i) => (
            <Icon key={i} as={Carrot} size={18} color={i < freezes ? 'carrot' : 'input'} />
          ))}
          <Text variant="label" className="text-[15px]">
            {jokers}
          </Text>
        </View>
        <Text variant="caption">
          {t(
            'Rettet automatisch einen verpassten Tag. Alle 7 Zieltage in Folge gibt es einen neuen (max. 2).',
            'Saves a missed day automatically. You earn one for every 7 goal days in a row (max 2).',
          )}
        </Text>
      </View>
    </Card>
  )
}

function Stat({ icon, color, label, value }: { icon: LucideIcon; color: ColorName; label: string; value: string }) {
  return (
    <Card accessible accessibilityLabel={`${label}: ${value}`} className="min-w-[100px] flex-1 basis-[28%] gap-2 p-4">
      <Icon as={icon} size={22} color={color} />
      <View className="gap-0.5">
        <Text variant="headline" className="font-display text-[20px] leading-[25px]">
          {value}
        </Text>
        <Text variant="caption">{label}</Text>
      </View>
    </Card>
  )
}
