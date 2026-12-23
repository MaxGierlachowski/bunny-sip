import { View } from 'react-native'
import { router, useIsFocused } from 'expo-router'
import { useState } from 'react'
import { activeEntries, dayKey, drinkInfo, effectiveMl, entriesForDay, todayStats, weekPath, type BunnyStatus, type DrinkEntry } from '@shared/index.ts'
import { BunnyScene } from '@/components/bunny/BunnyScene'
import { PlusBadge } from '@/features/plus/plus-badge'
import { Confetti } from '@/components/bunny/Confetti'
import { Button, ScreenScroll, Text } from '@/components/ui'
import { useBuddy } from '@/features/burrow/buddy'
import { AdventBanner, FairyLights, ScreenSnow, SnowCap, christmasGreeting, christmasMood, christmasScene, useChristmas } from '@/features/christmas'
import { FriendsToday } from '@/features/friends/friends-today'
import { WeeklyUpsell } from '@/features/plus/upsell-card'
import { usePlus, usePlusShown } from '@/features/plus/state'
import { t } from '@/lib/lang'
import { useApp, useWallet } from '@/store'
import { BonusPath, bonusWalked } from './bonus-path'
import { EmotePicker, EmotePlusHint, emoteLine, useEmotes } from './emote-picker'
import { EntryList } from './entry-list'
import { HeroBackdrop } from './hero-backdrop'
import { longDate, volumeLabel } from './format'
import { QuickAdd } from './quick-add'
import { TodayProgress } from './today-progress'
import { useAchievementToasts, useGoalCelebration, useTrailMoments } from './use-moments'
import { useNow } from './use-now'
import { WeekPathMap } from './week-path'

/** Today shows the newest drinks only; the rest are one tap away on the day page. */
const RECENT = 3
/** Scrolled further than this, the hero (bunny and glass) is out of view. */
const HERO_HEIGHT = 520

/** Today tab: greeting, bunny and glass, the numbers, one-tap cups and today's drinks. */
export function TodayScreen() {
  const now = useNow()
  const entries = useApp((s) => s.entries)
  const settings = useApp((s) => s.settings)
  const celebratedDay = useApp((s) => s.celebratedDay)
  // The glass and the bunny only animate while they can be seen: this tab is shown and the hero is not scrolled away.
  const focused = useIsFocused()
  const [heroInView, setHeroInView] = useState(true)
  const isChristmasLook = useChristmas(now).look

  const stats = todayStats(entries, settings, now)
  const today = entriesForDay(entries, stats.dayKey, settings.dayStart).reverse()
  const logKey = loggedToday(entries, stats.dayKey, settings.dayStart)
  const path = weekPath(entries, settings, stats.dayKey)
  const wallet = useWallet()
  const plus = usePlus()
  const plusShown = usePlusShown()
  const buddy = useBuddy()
  const emotes = useEmotes(plus, logKey)
  const totalMl = activeEntries(entries).reduce((sum, e) => sum + effectiveMl(e), 0)
  useGoalCelebration(stats)
  useAchievementToasts(now)
  useTrailMoments(path, wallet)

  const name = settings.bunnyName || 'Hops'
  const sceneLabel = `${moodLine(stats.status, name)} ${t('Glas', 'Glass')}: ${volumeLabel(stats.drankMl, settings.units)} / ${volumeLabel(stats.goalMl, settings.units)}`

  return (
    <ScreenScroll
      contentContainerClassName="gap-6 px-5"
      eyebrow={longDate(now)}
      title={isChristmasLook ? christmasGreeting(now) : greeting(now)}
      titleVariant="title"
      subtitle={emotes.emote ? emoteLine(emotes.emote, name) : (isChristmasLook && christmasMood(stats.status, name)) || moodLine(stats.status, name)}
      action={plus ? <PlusBadge className="self-center" tone="soft" /> : undefined}
      above={isChristmasLook && <FairyLights paused={!focused} />}
      scrollEventThrottle={16}
      onScroll={(e) => setHeroInView(e.nativeEvent.contentOffset.y < HERO_HEIGHT)}
    >

      <View className="gap-4">
        <View className="-mt-4">
          <HeroBackdrop scene={isChristmasLook ? christmasScene(settings.scene) : settings.scene} weather={settings.weather} paused={!focused || !heroInView} />
          <BunnyScene
            progress={stats.progress}
            mood={stats.status}
            outfit={settings.outfit}
            fur={settings.fur}
            buddy={buddy}
            emote={emotes.emote}
            onBunnyPress={emotes.tapBunny}
            bunnyPressLabel={plus ? t(`${name} antippen: Emotes`, `Tap ${name}: emotes`) : t(`${name} antippen`, `Tap ${name}`)}
            companion={settings.companion}
            paused={!focused || !heroInView}
            hopKey={logKey + emotes.hops}
            dropKey={logKey}
            liquidColor={today[0] ? drinkInfo(today[0].drink).color : null}
            accessibilityLabel={sceneLabel}
          />
          <Confetti trigger={celebratedDay ? Date.parse(celebratedDay) : 0} />
          {emotes.picker && <EmotePicker fur={settings.fur} current={emotes.emote} onPick={emotes.play} onClose={emotes.closePicker} />}
          {emotes.hint && <EmotePlusHint />}
        </View>
        <TodayProgress stats={stats} units={settings.units} name={name} />
      </View>

      <WeeklyUpsell weekKey={path.weekKey} dayKey={stats.dayKey} success={path.complete && stats.drankMl >= stats.goalMl} />

      <QuickAdd cups={settings.cups} units={settings.units} />

      {isChristmasLook && <AdventBanner dayKey={stats.dayKey} paused={!focused} />}

      <FriendsToday todayKey={stats.dayKey} />

      <View className="gap-3">
        <View className="flex-row items-center justify-between gap-3">
          <Text variant="headline" accessibilityRole="header" className="text-[20px] leading-[26px]">
            {t('Heute getrunken', 'Today’s drinks')}
          </Text>
          {today.length > 0 && <Text variant="caption">{today.length === 1 ? t('1 Getränk', '1 drink') : t(`${today.length} Getränke`, `${today.length} drinks`)}</Text>}
        </View>
        {today.length ? (
          <>
            <SnowCap on={isChristmasLook}>
              <EntryList entries={today.slice(0, RECENT)} units={settings.units} />
            </SnowCap>
            {today.length > RECENT && (
              <Button variant="ghost" size="sm" haptic="select" onPress={() => router.push(`/day/${stats.dayKey}`)}>
                {t(`Alle ${today.length} anzeigen`, `Show all ${today.length}`)}
              </Button>
            )}
          </>
        ) : (
          <SnowCap on={isChristmasLook}>
            <View className="items-center gap-1 rounded-card border-2 border-dashed border-border px-6 py-7">
              <Text variant="headline" className="text-center">
                {t('Noch kein Schluck heute', 'No sips yet today')}
              </Text>
              <Text variant="caption" className="text-center text-[15px] leading-[21px]">
                {t(`Tippe oben auf ein Glas, ${name} ist bereit, wenn du es bist.`, `Tap a cup above, ${name} is ready when you are.`)}
              </Text>
            </View>
          </SnowCap>
        )}
      </View>

      <WeekPathMap
        path={path}
        rewards={wallet}
        totalMl={totalMl}
        goalMl={settings.goalMl}
        units={settings.units}
        name={name}
        outfit={settings.outfit}
        fur={settings.fur}
        buddy={buddy}
        walkerOnBonus={bonusWalked(path, settings, plus) > 0}
      />

      {plusShown && (
        <BonusPath path={path} plus={plus} balance={wallet.balance} goalMl={settings.goalMl} units={settings.units} name={name} outfit={settings.outfit} fur={settings.fur} buddy={buddy} />
      )}
      {isChristmasLook && <ScreenSnow paused={!focused} />}
    </ScreenScroll>
  )
}

/** Count of drinks ever logged into today, tombstones included, so it only grows: it drives the hop and the drop. */
function loggedToday(entries: DrinkEntry[], key: string, dayStart: string) {
  return entries.filter((e) => dayKey(new Date(e.loggedAt), dayStart) === key).length
}

function greeting(now: Date) {
  const h = now.getHours()
  if (h >= 4 && h < 11) return t('Guten Morgen!', 'Good morning!')
  if (h >= 11 && h < 17) return t('Hallo!', 'Hello!')
  if (h >= 17 && h < 22) return t('Guten Abend!', 'Good evening!')
  return t('Hallo, Nachteule!', 'Hi, night owl!')
}

function moodLine(status: BunnyStatus, name: string) {
  switch (status) {
    case 'sleepy':
      return t(`${name} reibt sich noch die Augen.`, `${name} is still rubbing their eyes.`)
    case 'thirsty':
      return t(`${name} hätte gern einen Schluck.`, `${name} would love a sip.`)
    case 'celebrating':
      return t(`${name} feiert mit dir!`, `${name} is celebrating with you!`)
    default:
      return t(`${name} ist gut gelaunt.`, `${name} is in a happy mood.`)
  }
}
