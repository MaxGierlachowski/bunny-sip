import { router } from 'expo-router'
import { useEffect, useRef } from 'react'
import { AccessibilityInfo } from 'react-native'
import { ACHIEVEMENTS, achievementById, evaluateAchievements, newlyUnlocked, type Rewards, type TodayStats, type WeekPath } from '@shared/index.ts'
import { Button } from '@/components/ui'
import { outfitName } from '@/features/burrow/outfits'
import { askForReviewAfterSuccess } from '@/features/support/review'
import { track } from '@/lib/analytics'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { useApp } from '@/store'

/**
 * Goal celebration, once per day: marks the day (which fires the confetti and the celebrating bunny),
 * plays the success haptic and tells screen readers. Never a modal.
 */
export function useGoalCelebration(stats: TodayStats) {
  const celebratedDay = useApp((s) => s.celebratedDay)
  const reached = stats.drankMl >= stats.goalMl && stats.goalMl > 0
  useEffect(() => {
    if (!reached || celebratedDay === stats.dayKey) return
    useApp.getState().markCelebrated(stats.dayKey)
    track('goal_reached')
    haptic.success()
    AccessibilityInfo.announceForAccessibility(t('Tagesziel erreicht!', 'Daily goal reached!'))
    // After the confetti: the store's rating dialog, if shared/review.ts allows it. No cleanup: marking the day re-runs this effect.
    setTimeout(() => void askForReviewAfterSuccess(), 3500)
  }, [reached, celebratedDay, stats.dayKey])
  return celebratedDay === stats.dayKey
}

/** Shows a friendly, non blocking toast for outfits unlocked since the user last heard about them. */
export function useAchievementToasts(now: Date) {
  const entries = useApp((s) => s.entries)
  const settings = useApp((s) => s.settings)
  const seen = useApp((s) => s.seenAchievements)
  const seenProgress = ACHIEVEMENTS.map((a) => ({ id: a.id, value: 0, target: a.target, unlocked: seen.includes(a.id) }))
  const fresh = newlyUnlocked(seenProgress, evaluateAchievements(entries, settings, now)).join(',')

  useEffect(() => {
    if (!fresh) return
    const ids = fresh.split(',')
    // Let the log animation finish first.
    const timer = setTimeout(() => {
      useApp.getState().markAchievementsSeen(ids)
      const outfits = ids.map((id) => outfitName(achievementById(id)?.outfit))
      const id = `outfit-${fresh}`
      toast(
        ids.length === 1
          ? t(`Neues Outfit freigeschaltet: ${outfits[0]}`, `New outfit unlocked: ${outfits[0]}`)
          : t(`${ids.length} neue Outfits freigeschaltet`, `${ids.length} new outfits unlocked`),
        {
          id,
          duration: 6000,
          action: (
            <Button
              variant="secondary"
              size="sm"
              haptic="select"
              onPress={() => {
                toast.dismiss(id)
                router.navigate('/burrow')
              }}
            >
              {t('Ansehen', 'View')}
            </Button>
          ),
        },
      )
    }, 900)
    return () => clearTimeout(timer)
  }, [fresh])
}

/** Coins picked up on the weekly trail and the epic at its end, told with a toast while the app is open. */
export function useTrailMoments(path: WeekPath, rewards: Rewards) {
  const epic = rewards.epics.at(-1)
  const last = useRef({ week: path.weekKey, coins: path.coins, complete: path.complete })
  useEffect(() => {
    const before = last.current
    last.current = { week: path.weekKey, coins: path.coins, complete: path.complete }
    if (before.week !== path.weekKey || path.coins <= before.coins) return
    const gained = path.coins - before.coins
    // After the drop and the hop, while the bunny walks.
    const timer = setTimeout(() => {
      if (!path.complete || before.complete) {
        toast(t(`+${gained} Münzen auf dem Wochenpfad`, `+${gained} coins on the weekly trail`), { id: `coins-${path.weekKey}` })
        return
      }
      haptic.success()
      setTimeout(() => void askForReviewAfterSuccess(), 4000)
      const id = `epic-${path.weekKey}`
      toast(epic ? t(`Wochenziel geschafft! Epic freigeschaltet: ${outfitName(epic)}`, `Weekly goal done! Epic unlocked: ${outfitName(epic)}`) : t(`Wochenziel geschafft! +${gained} Münzen`, `Weekly goal done! +${gained} coins`), {
        id,
        duration: 7000,
        action: (
          <Button
            variant="secondary"
            size="sm"
            haptic="select"
            onPress={() => {
              toast.dismiss(id)
              router.navigate('/burrow')
            }}
          >
            {t('Ansehen', 'View')}
          </Button>
        ),
      })
    }, 1200)
    return () => clearTimeout(timer)
  }, [path.weekKey, path.coins, path.complete, epic])
}
