import { useId } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'
import { daysToChristmasEve } from '@shared/index.ts'
import { Bunny } from '@/components/bunny/Bunny'
import { Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { useApp } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { Snowfall } from './Snowfall'

/** Countdown to Christmas Eve on Heute, with the bunny in its Santa hat peeking in. Nothing after the 24th. */
export function AdventBanner({ dayKey, paused }: { dayKey: string; paused?: boolean }) {
  const name = useApp((s) => s.settings.bunnyName) || 'Hops'
  const outfit = useApp((s) => s.settings.outfit)
  const fur = useApp((s) => s.settings.fur)
  const { berry } = useThemeColors()
  const id = `advent${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const days = daysToChristmasEve(dayKey)
  if (days === null) return null

  const title =
    days === 0
      ? t('Heute ist Heiligabend!', 'It’s Christmas Eve!')
      : days === 1
        ? t('Noch 1 Tag bis Heiligabend', '1 more day until Christmas Eve')
        : t(`Noch ${days} Tage bis Heiligabend`, `${days} more days until Christmas Eve`)
  const text =
    outfit === 'santa-hat'
      ? t(`${name} hat die Mütze schon auf.`, `${name} already has the hat on.`)
      : t('Die Weihnachtskollektion wartet im Hasenbau.', 'The Christmas collection is waiting in the burrow.')

  return (
    <View accessible accessibilityLabel={`${t('Advent', 'Advent')}. ${title}. ${text}`} className="min-h-[120px] flex-row items-center gap-1 overflow-hidden rounded-card py-4 pl-5">
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          {/* Light from the bottom right corner over berry, darker towards the top left. */}
          <RadialGradient id={id} cx="100%" cy="100%" rx="120%" ry="140%" fx="100%" fy="100%">
            <Stop offset={0} stopColor="#FFFFFF" stopOpacity={0.18} />
            <Stop offset={0.55} stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset={1} stopColor="#000000" stopOpacity={0.15} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={berry} />
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      <Snowfall paused={paused} style={{ opacity: 0.45 }} />
      <View className="flex-1 gap-0.5">
        <Text className="font-sans-extrabold text-[12px] uppercase leading-[16px] tracking-wider text-white opacity-80">{t('Advent', 'Advent')}</Text>
        <Text className="font-display-bold text-[21px] leading-[26px] text-white">{title}</Text>
        <Text className="mt-0.5 font-sans-semibold text-[14px] leading-[19px] text-white opacity-90">{text}</Text>
      </View>
      <View className="-mb-[30px] mr-1.5 self-end">
        <Bunny mood="happy" outfit="santa-hat" fur={fur} size={88} shadow={false} decorative paused={paused} />
      </View>
    </View>
  )
}
