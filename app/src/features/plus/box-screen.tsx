import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { Sparkles, X } from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg'
import { closedBoxes, shopItem, type BoxResult, type Rarity } from '@shared/index.ts'
import { itemArt } from '@/components/bunny/art'
import { Button, Icon, Text } from '@/components/ui'
import { locale } from '@/features/today/format'
import { ApiError } from '@/lib/api'
import { track } from '@/lib/analytics'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { useApp } from '@/store'
import { useThemeColors, type ColorName } from '@/theme/colors'
import { BoxArt } from './box-offer'
import { Gradient } from './gradient'
import { ItemArt } from './item-art'
import { outfitName } from '@/features/burrow/outfits'
import { RarityPill } from './rarity'
import { openBox } from './store-api'

const RING: Record<Rarity, ColorName> = { normal: 'primary', epic: 'epic', legendary: 'carrot' }
const RAY: Record<Rarity, ColorName> = { normal: 'primary', epic: 'epic', legendary: 'legendarySoft' }
const GROUND: Record<Rarity, ColorName> = { normal: 'muted', epic: 'epicGround', legendary: 'legendaryGround' }

/** A friendly line for a box the server would not open. */
function boxError(error: unknown) {
  if (error instanceof ApiError && error.code === 'NO_BOX') return t('Diese Box ist schon offen oder abgelaufen.', 'This box is already open or has expired.')
  if (error instanceof ApiError && error.kind === 'rateLimited') return t('So viele Boxen! Versuch es in einer Weile noch einmal.', 'So many boxes! Please try again in a little while.')
  return t('Die Box ließ sich gerade nicht öffnen. Versuch es gleich noch einmal.', "The box couldn't be opened right now. Please try again in a moment.")
}

const close = () => (router.canGoBack() ? router.back() : router.replace('/'))
const nextSource = () => closedBoxes(useApp.getState().settings, useApp.getState().store)[0]

/** Soft sun rays behind the prize, fading out towards the edge. */
function Rays({ color }: { color: string }) {
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2
    const b = a + Math.PI / 24
    const p = (angle: number) => `${200 + Math.cos(angle) * 420} ${200 + Math.sin(angle) * 420}`
    return `M200 200 L${p(a)} L${p(b)} Z`
  })
  return (
    <Svg width={400} height={400} viewBox="0 0 400 400" style={{ position: 'absolute' }} aria-hidden>
      <Defs>
        <RadialGradient id="ray" gradientUnits="userSpaceOnUse" cx={200} cy={200} r={200}>
          <Stop offset={0.3} stopColor={color} stopOpacity={0.4} />
          <Stop offset={1} stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {rays.map((d) => (
        <Path key={d} d={d} fill="url(#ray)" />
      ))}
    </Svg>
  )
}

/**
 * Route /box (optional ?source=): opens closed boxes one by one through the server, which rolls them. A short reveal
 * (under 2 s), no "almost" hints; "Wear it now" puts an item on right away.
 */
export function BoxScreen() {
  const insets = useSafeAreaInsets()
  const colors = useThemeColors()
  const { source } = useLocalSearchParams<{ source?: string }>()
  const fur = useApp((s) => s.settings.fur)
  const name = useApp((s) => s.settings.bunnyName) || 'Hops'
  const [total] = useState(() => (source ? 1 : 0) + closedBoxes(useApp.getState().settings, useApp.getState().store).filter((s) => s !== source).length)
  const [opened, setOpened] = useState(0)
  const [result, setResult] = useState<BoxResult | null>(null)
  const started = useRef(false)

  const open = async (box: string | undefined) => {
    if (!box) return close()
    setResult(null)
    try {
      const next = await openBox(box)
      setOpened((n) => n + 1)
      setResult(next)
      track('box_opened', { rarity: next.rarity, source: box.split(':')[0] })
      haptic.success()
    } catch (error) {
      const code = error instanceof ApiError ? error.code : undefined
      if (code === 'PLUS_REQUIRED') {
        toast(t('Diese Box öffnet sich mit Plus.', 'This box opens with Plus.'))
        return router.replace({ pathname: '/plus', params: { placement: box.startsWith('challenge:') ? 'challenges' : 'bonus' } })
      }
      toast.error(boxError(error))
      close()
    }
  }

  useEffect(() => {
    if (started.current) return
    started.current = true
    void open(source ?? nextSource())
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const left = result ? closedBoxes(useApp.getState().settings, result.store).length : 0
  const wear = () => {
    if (!result?.item) return
    useApp.getState().updateSettings({ [shopItem(result.item)?.kind ?? 'outfit']: result.item })
    router.navigate('/burrow')
  }

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingBottom: insets.bottom + 12 }}>
      <View className="h-[52px] flex-row items-center justify-between px-3">
        <Text className="pl-2 font-sans-bold text-[14px] text-muted-foreground">
          {t(`Box ${Math.max(opened, 1)} von ${Math.max(total, 1)}`, `Box ${Math.max(opened, 1)} of ${Math.max(total, 1)}`)}
        </Text>
        <Button variant="ghost" size="icon" icon={X} className="bg-card" accessibilityLabel={t('Schließen', 'Close')} haptic="select" onPress={close} />
      </View>

      <View className="flex-1 items-center justify-center gap-3 overflow-hidden px-6">
        <View className="size-[400px] items-center justify-center">
          {result && <Rays color={colors[RAY[result.rarity]]} />}
          <View className="size-[230px] items-center justify-end">
            {/* The ring with a soft glow; the prize stands in it and its ears may reach out over the top. */}
            <View
              className="absolute inset-0 overflow-hidden rounded-full"
              style={{ borderWidth: 6, borderColor: colors[result ? RING[result.rarity] : 'border'], backgroundColor: colors[result ? GROUND[result.rarity] : 'card'] }}
            >
              <Gradient kind="glow" colors={[colors.card, colors.card]} />
            </View>
            {!result ? (
              <View className="flex-1 justify-center">
                <BoxArt size={140} />
              </View>
            ) : (
              <Animated.View key={result.source} entering={ZoomIn.duration(450)} style={{ marginBottom: result.item ? 14 : 0 }}>
                {result.item ? <ItemArt id={result.item} fur={fur} size={220} /> : <Image source={itemArt['coins-medium']} style={{ width: 150, height: 150, marginBottom: 30 }} contentFit="contain" />}
              </Animated.View>
            )}
          </View>
          {result && (
            <>
              <View className="absolute top-[70px] left-[70px]">
                <Icon as={Sparkles} color="coinLight" size={26} />
              </View>
              <View className="absolute top-[110px] right-[70px]">
                <Icon as={Sparkles} color="coinLight" size={22} />
              </View>
            </>
          )}
        </View>

        <View className="-mt-12 items-center gap-2" accessibilityLiveRegion="polite">
          {result ? (
            <>
              <RarityPill rarity={result.rarity} className="self-center" />
              <Text variant="display" className="text-center text-[32px] leading-[38px]">
                {result.item ? outfitName(result.item) : t(`+${result.coins.toLocaleString(locale)} Münzen`, `+${result.coins.toLocaleString(locale)} coins`)}
              </Text>
              <Text className="text-center font-sans-semibold text-[15px] leading-[21px] text-muted-foreground">
                {result.item
                  ? t(`Neu in deinem Schrank. ${name} freut sich riesig.`, `New in your wardrobe. ${name} is thrilled.`)
                  : t('Du hast schon alles dieser Seltenheit, dafür gibt es Münzen.', 'You already own everything of this rarity, so you get coins.')}
              </Text>
            </>
          ) : (
            <Text className="text-center font-sans-semibold text-[15px] text-muted-foreground">{t('Die Box geht auf …', 'Opening the box …')}</Text>
          )}
        </View>
      </View>

      <View className="gap-1 px-6">
        {result?.item ? (
          <Button size="lg" onPress={wear}>
            {t('Gleich anziehen', 'Wear it now')}
          </Button>
        ) : (
          <Button size="lg" disabled={!result} onPress={close}>
            {t('Super', 'Great')}
          </Button>
        )}
        {result && left > 0 && (
          <Button variant="ghost" haptic="select" onPress={() => void open(nextSource())}>
            {t(`Nächste Box öffnen · ${left} übrig`, `Open next box · ${left} left`)}
          </Button>
        )}
      </View>
    </View>
  )
}
