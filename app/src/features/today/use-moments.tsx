import { router } from 'expo-router'
import { useEffect } from 'react'
import { AccessibilityInfo } from 'react-native'
import { ACHIEVEMENTS, achievementById, evaluateAchievements, newlyUnlocked, type TodayStats } from '@shared/index.ts'
import { Button } from '@/components/ui'
import { outfitName } from '@/features/burrow/outfits'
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
    haptic.success()
    AccessibilityInfo.announceForAccessibility(t('Tagesziel erreicht!', 'Daily goal reached!'))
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
