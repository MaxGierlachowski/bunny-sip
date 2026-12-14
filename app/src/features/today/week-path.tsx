import { router } from 'expo-router'
import { Check, Lightbulb, Lock, Sparkles } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg'
import { EPIC_OUTFITS, PATH_DAYS, STATIONS, type Rewards, type Units, type WeekPath } from '@shared/index.ts'
import { Coin } from '@/components/bunny/Coin'
import { EdgeFade, Icon, PressableScale, Text } from '@/components/ui'
import { BunnyThumb } from '@/features/burrow/bunny-thumb'
import { outfitName } from '@/features/burrow/outfits'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'
import { useThemeColors } from '@/theme/colors'
import { volumeLabel } from './format'
import { funFact } from './fun-facts'
import { PATH_HEIGHT, PATH_LENGTH, PATH_TOP, freeSide, lengthAt, pointAt, stationPoint, trail, type PathPoint } from './path-geometry'

const AnimatedPath = Animated.createAnimatedComponent(Path)
const BUNNY = 72
const FACTS = STATIONS.filter((s) => s.kind === 'fact')

type Props = {
  path: WeekPath
  rewards: Rewards
  /** Everything drunk so far, for the fun facts. */
  totalMl: number
  goalMl: number
  units: Units
  name: string
  outfit: string | null
  fur?: string | null
  /** Plus drink buddy walking instead of the bunny. */
  buddy?: string | null
  /** The walker has moved on to the bonus path below. */
  walkerOnBonus?: boolean
}

/**
 * The weekly trail under the day view: the bunny walks down it with every sip, picks up coins at each half goal,
 * finds fun facts on signs and reaches the chest (an epic outfit) after six daily goals. Fades in at the top.
 */
export function WeekPathMap({ path, rewards, totalMl, goalMl, units, name, outfit, fur, buddy, walkerOnBonus }: Props) {
  const [width, setWidth] = useState(0)
  const remainingMl = Math.max(0, (PATH_DAYS - path.walked) * goalMl)
  const summary = path.complete
    ? t('Wochenziel geschafft!', 'Weekly goal done!')
    : t(
        `${dayCount(path.walked)} von ${PATH_DAYS} Tageszielen · noch ${path.daysLeft} ${path.daysLeft === 1 ? 'Tag' : 'Tage'}`,
        `${dayCount(path.walked)} of ${PATH_DAYS} daily goals · ${path.daysLeft} ${path.daysLeft === 1 ? 'day' : 'days'} left`,
      )

  return (
    <View className="gap-1">
      <View className="flex-row items-center justify-between gap-3">
        <Text variant="headline" accessibilityRole="header" className="text-[20px] leading-[26px]">
          {t('Wochenpfad', 'Weekly trail')}
        </Text>
        <CoinChip balance={rewards.balance} />
      </View>
      <Text variant="caption" className="text-[15px] leading-[20px]">
        {summary}
      </Text>

      <View
        className="-mx-5"
        style={{ height: PATH_HEIGHT }}
        onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
        accessible
        accessibilityLabel={t(
          `${name} ist ${dayCount(path.walked)} von ${PATH_DAYS} Tageszielen weit, ${path.coins} Münzen gesammelt.`,
          `${name} is ${dayCount(path.walked)} of ${PATH_DAYS} daily goals along, ${path.coins} coins collected.`,
        )}
      >
        {width > 0 && (
          <>
            <Trail width={width} progress={path.progress} />
            {STATIONS.map((station, i) =>
              station.kind === 'coins' ? (
                <CoinStation key={i} coins={station.coins} p={stationPoint(station.at, width)} reached={path.walked >= station.at} />
              ) : station.kind === 'fact' ? (
                <FactSign
                  key={i}
                  p={stationPoint(station.at, width)}
                  left={freeSide(station.at / PATH_DAYS) === 'left'}
                  width={width}
                  reached={path.walked >= station.at}
                  text={funFact(FACTS.indexOf(station), totalMl, path.weekMl, name, units)}
                  hint={t(`Fun Fact in ${volumeLabel((station.at - path.walked) * goalMl, units)}`, `Fun fact in ${volumeLabel((station.at - path.walked) * goalMl, units)}`)}
                />
              ) : null,
            )}
            <Chest width={width} path={path} rewards={rewards} remaining={volumeLabel(remainingMl, units)} />
          </>
        )}
        <EdgeFade fade={24} />
        {width > 0 && !walkerOnBonus && <PathBunny width={width} progress={path.progress} outfit={outfit} fur={fur} buddy={buddy} />}
      </View>
    </View>
  )
}

/** "2,5" daily goals. */
function dayCount(walked: number) {
  return (Math.floor(walked * 10) / 10).toLocaleString(undefined, { maximumFractionDigits: 1 })
}

export function CoinChip({ balance }: { balance: number }) {
  return (
    <PressableScale
      haptic="select"
      accessibilityRole="button"
      accessibilityLabel={t(`${balance} Münzen, zum Hasenbau`, `${balance} coins, open the burrow`)}
      onPress={() => router.navigate('/burrow')}
      className="-my-2 min-h-12 justify-center"
    >
      {/* The pill stays small; the pressable around it keeps a 48 dp target. */}
      <View className="flex-row items-center gap-1.5 rounded-full bg-card px-3 py-1.5 shadow-soft dark:border dark:border-border dark:shadow-none">
        <Coin size={20} />
        <Text className="font-sans-bold text-[16px] leading-[20px]">{balance.toLocaleString()}</Text>
      </View>
    </PressableScale>
  )
}

/** The trail, its stepping stones, the water line walked so far and a few flowers on the side. */
function Trail({ width, progress }: { width: number; progress: number }) {
  const colors = useThemeColors()
  const reduceMotion = useReducedMotion()
  const { d, length } = trail(width)
  const walked = useSharedValue(reduceMotion ? progress : 0)

  useEffect(() => {
    walked.set(reduceMotion ? progress : withTiming(progress, walkTiming(progress)))
  }, [walked, progress, reduceMotion])

  const props = useAnimatedProps(() => ({ strokeDashoffset: length - lengthAt(walked.get(), width) }))

  return (
    <Svg width={width} height={PATH_HEIGHT} style={{ position: 'absolute' }} aria-hidden>
      {DECOR.map((item, i) => (
        <Decoration key={i} {...item} width={width} />
      ))}
      <Path d={d} stroke={colors.input} strokeWidth={30} strokeLinecap="round" fill="none" opacity={0.55} />
      <Path d={d} stroke={colors.card} strokeWidth={5} strokeLinecap="round" strokeDasharray="1 15" fill="none" opacity={0.9} />
      <AnimatedPath d={d} stroke={colors.water} strokeWidth={12} strokeLinecap="round" fill="none" strokeDasharray={[length, length]} animatedProps={props} opacity={0.9} />
    </Svg>
  )
}

/** Longer walks take a little longer, never more than two seconds. */
function walkTiming(progress: number) {
  return { duration: 700 + Math.min(1300, progress * 1600), easing: Easing.inOut(Easing.quad) }
}

/** The bunny on the trail: walks to the new spot with little hops whenever the week's progress changes. */
function PathBunny({ width, progress, outfit, fur, buddy }: { width: number; progress: number; outfit: string | null; fur?: string | null; buddy?: string | null }) {
  const reduceMotion = useReducedMotion()
  const walked = useSharedValue(reduceMotion ? progress : 0)
  const bounce = useSharedValue(0)

  useEffect(() => {
    if (reduceMotion) {
      walked.set(progress)
      return
    }
    const timing = walkTiming(progress)
    walked.set(withTiming(progress, timing))
    bounce.set(withSequence(withTiming(1, { duration: 80 }), withTiming(1, { duration: timing.duration - 160 }), withTiming(0, { duration: 80 })))
  }, [walked, bounce, progress, reduceMotion])

  const style = useAnimatedStyle(() => {
    const p = pointAt(walked.get(), width)
    const hop = Math.abs(Math.sin(walked.get() * Math.PI * 36)) * 10 * bounce.get()
    return { transform: [{ translateX: p.x - BUNNY / 2 }, { translateY: p.y - BUNNY * 1.22 - hop }] }
  })

  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <BunnyThumb outfit={outfit} fur={fur} buddy={buddy} size={BUNNY} />
    </Animated.View>
  )
}

export function CoinStation({ coins, p, reached }: { coins: number; p: PathPoint; reached: boolean }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: p.x - 21, top: p.y - 21 }} className="items-center">
      <View className={cn('size-[42px] items-center justify-center rounded-full border-2', reached ? 'border-[#F5A524] bg-[#FFF1C9]' : 'border-input bg-card')}>
        <Coin size={coins >= 10 ? 28 : 24} dim={!reached} />
        {reached ? (
          <View className="absolute -top-1 -right-1 size-[18px] items-center justify-center rounded-full bg-mint">
            <Icon as={Check} size={11} strokeWidth={3.5} color="card" />
          </View>
        ) : (
          <View className="absolute -top-1.5 -right-3 rounded-full bg-card px-1.5 py-px shadow-soft dark:bg-muted">
            <Text className="font-sans-bold text-[11px] leading-[14px] text-muted-foreground">+{coins}</Text>
          </View>
        )}
      </View>
    </View>
  )
}

export function FactSign({ p, left, width, reached, text, hint }: { p: PathPoint; left: boolean; width: number; reached: boolean; text: string; hint: string }) {
  const cardWidth = width * 0.5 - 28
  return (
    <>
      <View pointerEvents="none" style={{ position: 'absolute', left: p.x - 8, top: p.y - 8 }} className={cn('size-4 rounded-full border-2 border-card', reached ? 'bg-carrot' : 'bg-input')} />
      {/* A tall box centred on the sign, so the card centres on it whatever its height. */}
      <View pointerEvents="none" style={{ position: 'absolute', width: cardWidth, top: p.y - 90, height: 180, [left ? 'left' : 'right']: 16 }} className="justify-center">
        <View className={cn('gap-1 rounded-2xl p-3', reached ? 'bg-card shadow-soft dark:border dark:border-border dark:shadow-none' : 'border-2 border-dashed border-input')}>
          <View className="flex-row items-center gap-1">
            <Icon as={Lightbulb} size={13} strokeWidth={2.75} color={reached ? 'carrot' : 'mutedForeground'} />
            <Text variant="caption" className={cn('font-sans-bold text-[11px] uppercase tracking-wider', reached ? 'text-carrot' : 'text-muted-foreground')}>
              {t('Fun Fact', 'Fun fact')}
            </Text>
          </View>
          <Text className={cn('text-[14px] leading-[19px]', !reached && 'text-muted-foreground')}>{reached ? text : hint}</Text>
        </View>
      </View>
    </>
  )
}

/** The end of the trail: this week's epic outfit (or bonus coins once all are won). */
function Chest({ width, path, rewards, remaining }: { width: number; path: WeekPath; rewards: Rewards; remaining: string }) {
  const end = pointAt(1, width)
  const index = rewards.completedWeeks - (path.complete ? 1 : 0)
  const epic = EPIC_OUTFITS[index]
  const coins = STATIONS.at(-1)?.coins ?? 0
  const title = epic ? outfitName(epic) : t(`${coins} Bonus Münzen`, `${coins} bonus coins`)
  const status = path.complete
    ? t(`Freigeschaltet! Plus ${coins} Münzen`, `Unlocked! Plus ${coins} coins`)
    : t(`Noch ${remaining} · plus ${coins} Münzen`, `${remaining} to go · plus ${coins} coins`)

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: end.y - 40 }} className="items-center gap-2 px-8">
      <View className={cn('size-20 items-center justify-center rounded-full border-4', path.complete ? 'border-[#B98CFF] bg-[#F1E6FF]' : 'border-input bg-card')}>
        {epic ? (
          <View style={{ opacity: path.complete ? 1 : 0.55 }}>
            <BunnyThumb outfit={epic} size={62} />
          </View>
        ) : (
          <Coin size={44} />
        )}
        <View className={cn('absolute -right-1 -bottom-1 size-7 items-center justify-center rounded-full', path.complete ? 'bg-[#9B6BFF]' : 'bg-muted')}>
          <Icon as={path.complete ? Sparkles : Lock} size={14} strokeWidth={2.75} color={path.complete ? 'card' : 'mutedForeground'} />
        </View>
      </View>
      <View className="items-center gap-0.5">
        <View className="flex-row items-center gap-2">
          {epic && (
            <View className="rounded-full bg-[#9B6BFF] px-2 py-0.5">
              <Text className="font-sans-bold text-[11px] uppercase leading-[14px] tracking-wider text-white">Epic</Text>
            </View>
          )}
          <Text variant="headline" className="text-center">
            {title}
          </Text>
        </View>
        <Text variant="caption" className="text-center text-[14px] leading-[19px]">
          {t('Wochenziel', 'Weekly goal')} · {status}
        </Text>
      </View>
    </View>
  )
}

type DecorKind = 'tuft' | 'flower' | 'pebble' | 'puddle'
type Decor = { f: number; kind: DecorKind; offset: number }

// Fixed scenery beside the trail, kept clear of the fact signs.
const DECOR: Decor[] = Array.from({ length: 16 }, (_, k) => ({ f: (k + 0.5) / 16, kind: (['tuft', 'flower', 'pebble', 'puddle'] as const)[k % 4], offset: ((k * 37) % 10) / 10 })).filter(
  (item) => FACTS.every((fact) => Math.abs(item.f - fact.at / PATH_DAYS) > 0.07),
)

function Decoration({ f, kind, offset, width }: Decor & { width: number }) {
  const colors = useThemeColors()
  const left = freeSide(f) === 'left'
  const x = width * (left ? 0.08 + 0.16 * offset : 0.76 + 0.16 * offset)
  const y = PATH_TOP + f * PATH_LENGTH
  switch (kind) {
    case 'tuft':
      return <Path d={`M${x - 7} ${y}Q${x - 6} ${y - 9} ${x - 9} ${y - 14}M${x} ${y}Q${x} ${y - 12} ${x + 1} ${y - 18}M${x + 7} ${y}Q${x + 6} ${y - 9} ${x + 10} ${y - 13}`} stroke={colors.mint} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.8} />
    case 'flower':
      return (
        <G opacity={0.9}>
          <Path d={`M${x} ${y + 10}L${x} ${y + 2}`} stroke={colors.mint} strokeWidth={2.5} strokeLinecap="round" />
          {[0, 72, 144, 216, 288].map((a) => (
            <Circle key={a} cx={x + 5 * Math.cos((a * Math.PI) / 180)} cy={y - 4 + 5 * Math.sin((a * Math.PI) / 180)} r={3.6} fill={colors.primary} />
          ))}
          <Circle cx={x} cy={y - 4} r={2.6} fill="#FFD166" />
        </G>
      )
    case 'pebble':
      return (
        <G opacity={0.7}>
          <Ellipse cx={x} cy={y} rx={8} ry={5} fill={colors.input} />
          <Ellipse cx={x + 10} cy={y + 3} rx={5} ry={3.5} fill={colors.input} />
        </G>
      )
    default:
      return <Ellipse cx={x} cy={y} rx={16} ry={6} fill={colors.water} opacity={0.25} />
  }
}
