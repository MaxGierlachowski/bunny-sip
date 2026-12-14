import { Image } from 'expo-image'
import { router } from 'expo-router'
import { Check, Gift, Lock } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { BONUS_STATIONS, closedBoxes, PATH_DAYS, type Settings, type Units, type WeekPath } from '@shared/index.ts'
import { itemArt } from '@/components/bunny/art'
import { PlusBadge } from '@/features/plus/plus-badge'
import { UpsellCard } from '@/features/plus/upsell-card'
import { Icon, PressableScale, Text } from '@/components/ui'
import { BunnyThumb } from '@/features/burrow/bunny-thumb'
import { openPlus } from '@/features/plus/state'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'
import { useApp } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { volumeLabel } from './format'
import { funFact } from './fun-facts'
import { BONUS_HEIGHT, bonusFreeSide, bonusPointAt, trail } from './path-geometry'
import { CoinChip, CoinStation, FactSign } from './week-path'

const BUNNY = 72

/** Distance walked on the bonus section: the best of this week while Plus is active, 0 without Plus. */
export function bonusWalked(path: WeekPath, settings: Settings, plus: boolean): number {
  return plus ? Math.max(path.bonus, settings.bonus?.[path.weekKey] ?? 0) : 0
}

type Props = {
  path: WeekPath
  plus: boolean
  balance: number
  totalMl: number
  goalMl: number
  units: Units
  name: string
  outfit: string | null
  fur?: string | null
  buddy?: string | null
}

/**
 * The Plus bonus path under the chest: the week's 7th daily goal with five more stations and a free mystery box.
 * Walking it is recorded in Settings.bonus while Plus is active. Free users see the real rewards behind a Plus gate.
 */
export function BonusPath({ path, plus, balance, totalMl, goalMl, units, name, outfit, fur, buddy }: Props) {
  const settings = useApp((s) => s.settings)
  const store = useApp((s) => s.store)
  const [width, setWidth] = useState(0)
  const [gate, setGate] = useState(true)
  const walked = bonusWalked(path, settings, plus)
  const reached = BONUS_STATIONS.filter((s) => s.at <= walked).length
  const toGo = (at: number) => volumeLabel(Math.max(0, PATH_DAYS - path.walked + at - walked) * goalMl, units)
  const source = `bonus:${path.weekKey}`
  const box = !plus ? 'locked' : walked < 1 ? 'waiting' : closedBoxes(settings, store).includes(source) ? 'open' : 'done'

  useEffect(() => {
    if (!plus) return
    const { settings, updateSettings } = useApp.getState()
    if (path.bonus > (settings.bonus?.[path.weekKey] ?? 0)) updateSettings({ bonus: { ...settings.bonus, [path.weekKey]: path.bonus } })
  }, [plus, path.weekKey, path.bonus])

  return (
    <View className="gap-1">
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-row items-center gap-2">
          <Text variant="headline" accessibilityRole="header" className="text-[20px] leading-[26px]">
            {t('Bonuspfad', 'Bonus trail')}
          </Text>
          <PlusBadge className="self-center" />
        </View>
        <CoinChip balance={balance} />
      </View>
      <Text variant="caption" className="text-[15px] leading-[20px]">
        {plus
          ? t(`Dein 7. Tagesziel · ${reached} von 5 Stationen`, `Your 7th daily goal · ${reached} of 5 stations`)
          : t('Dein 7. Tagesziel · 5 Extra Stationen', 'Your 7th daily goal · 5 extra stations')}
      </Text>

      <View className="-mx-5" style={{ height: BONUS_HEIGHT }} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
        {width > 0 && (
          <>
            <View style={{ position: 'absolute', inset: 0, opacity: plus ? 1 : 0.5 }} aria-hidden={!plus}>
              <BonusTrail width={width} walked={walked} plus={plus} />
              {BONUS_STATIONS.map((station, i) => {
                const p = bonusPointAt(station.at, width)
                if (station.kind === 'coins') return <CoinStation key={i} coins={station.coins} p={p} reached={walked >= station.at} />
                if (station.kind === 'fact')
                  return (
                    <FactSign
                      key={i}
                      p={p}
                      left={bonusFreeSide(station.at) === 'left'}
                      width={width}
                      reached={walked >= station.at}
                      text={funFact(3, totalMl, path.weekMl, name, units)}
                      hint={t(`Fun Fact in ${toGo(station.at)}`, `Fun fact in ${toGo(station.at)}`)}
                    />
                  )
                return null
              })}
            </View>
            {walked > 0 && <Walker width={width} walked={walked} outfit={outfit} fur={fur} buddy={buddy} />}
          </>
        )}
        <BoxStation y={bonusPointAt(1, 0).y} state={box} toGo={toGo(1)} onOpen={() => router.push({ pathname: '/box', params: { source } })} />
        {!plus && (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Bonuspfad mit Plus freischalten', 'Unlock the bonus trail with Plus')} onPress={() => openPlus('bonus')} style={{ position: 'absolute', inset: 0 }} />
            {/* On the day the week is done the weekly upsell card on top already asks, one ask per screen. */}
            {gate && !path.complete && (
              <View className="absolute inset-x-5" style={{ top: 120 }}>
                <UpsellCard
                  title={t('Dein Bonuspfad wartet', 'Your bonus trail is waiting')}
                  text={t('60 Münzen, ein Fun Fact und eine Mystery Box für deinen 7. Tag.', '60 coins, a fun fact and a mystery box for your 7th day.')}
                  art={<Image source={itemArt['mystery-box']} style={{ width: 96, height: 96 }} contentFit="contain" />}
                  cta={t('7 Tage gratis testen', 'Try 7 days free')}
                  onPress={() => openPlus('bonus')}
                  onClose={() => setGate(false)}
                />
              </View>
            )}
          </>
        )}
      </View>
    </View>
  )
}

/** The bunny or buddy just left of the trail at the walked spot, so stations and the fun fact card (right of the trail) stay visible. */
function Walker({ width, walked, ...thumb }: { width: number; walked: number; outfit: string | null; fur?: string | null; buddy?: string | null }) {
  const p = bonusPointAt(walked, width)
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: Math.max(4, p.x - BUNNY * 1.35), top: p.y - BUNNY * 0.95 }}>
      <BunnyThumb {...thumb} size={BUNNY} />
    </View>
  )
}

/** The bonus trail in Plus colours, filled up to the walked share. */
function BonusTrail({ width, walked, plus }: { width: number; walked: number; plus: boolean }) {
  const colors = useThemeColors()
  const { plusGround: ground } = useThemeColors()
  const { d } = trail(width, 80, bonusPointAt)
  return (
    <Svg width={width} height={BONUS_HEIGHT} style={{ position: 'absolute' }} aria-hidden>
      <Path d={d} stroke={plus ? ground : colors.input} strokeWidth={30} strokeLinecap="round" fill="none" opacity={plus ? 1 : 0.55} />
      <Path d={d} stroke={colors.card} strokeWidth={5} strokeLinecap="round" strokeDasharray="1 15" fill="none" opacity={0.9} />
      {walked > 0 && <Path d={trail(width, 80, bonusPointAt, walked).d} stroke="#FF8FB1" strokeWidth={12} strokeLinecap="round" fill="none" />}
    </Svg>
  )
}

type BoxState = 'locked' | 'waiting' | 'open' | 'done'

/** The mystery box at the end of the bonus path (Doop BoxStation): locked, on the way, ready to open or opened. */
function BoxStation({ y, state, toGo, onOpen }: { y: number; state: BoxState; toGo: string; onOpen: () => void }) {
  const caption = {
    locked: t('Gratis Box mit Plus', 'Free box with Plus'),
    waiting: t(`Bonusziel · noch ${toGo}`, `Bonus goal · ${toGo} to go`),
    open: t('Bonusziel geschafft · jetzt öffnen', 'Bonus goal done · open it now'),
    done: t('Geöffnet', 'Opened'),
  }[state]
  const badge = { locked: Lock, waiting: Gift, open: Gift, done: Check }[state]
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: y - 40 }} className="items-center gap-2">
      <PressableScale
        disabled={state !== 'open'}
        onPress={onOpen}
        accessibilityLabel={`Mystery Box, ${caption}`}
        className={cn('size-20 items-center justify-center rounded-full border-4', state === 'locked' ? 'border-input bg-card' : state === 'done' ? 'border-mint bg-card' : 'border-plus-soft bg-plus-ground')}
      >
        <Image source={itemArt['mystery-box']} style={{ width: 56, height: 56, opacity: state === 'locked' ? 0.5 : 1 }} contentFit="contain" />
        <View className={cn('absolute -right-1 -bottom-1 size-7 items-center justify-center rounded-full', state === 'locked' ? 'bg-muted' : state === 'done' ? 'bg-mint' : 'bg-card')}>
          <Icon as={badge} size={14} strokeWidth={2.75} color={state === 'locked' ? 'mutedForeground' : state === 'done' ? 'card' : '#C93A74'} />
        </View>
      </PressableScale>
      <View className="items-center gap-0.5">
        <View className="flex-row items-center gap-2">
          <PlusBadge className="self-center" />
          <Text variant="headline">Mystery Box</Text>
        </View>
        <Text variant="caption" className="text-center text-[14px] leading-[19px]">
          {caption}
        </Text>
      </View>
    </View>
  )
}
