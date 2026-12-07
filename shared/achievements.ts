/** Milestones that unlock bunny outfits (PLAN 2.1.4). Coin and epic outfits live in rewards.ts. */
import type { DrinkEntry, Lang, Settings } from './types.ts'
import { activeEntries, goalDayKeys, streak } from './stats.ts'

export const OUTFIT_IDS = ['scarf', 'bow', 'sunhat', 'headphones', 'flower', 'crown', 'glasses', 'cape', 'bandana', 'beret'] as const
export type OutfitId = (typeof OUTFIT_IDS)[number]

/** What an achievement counts: logged drinks, best streak, goal days or different drink types. */
export type AchievementKind = 'logs' | 'streak' | 'goals' | 'variety'

export type Achievement = {
  id: string
  kind: AchievementKind
  target: number
  outfit: OutfitId
  title: Record<Lang, string>
  description: Record<Lang, string>
}

export type AchievementProgress = { id: string; value: number; target: number; unlocked: boolean }

function streakAchievement(days: number, outfit: OutfitId, de: string, en: string): Achievement {
  return {
    id: `streak-${days}`,
    kind: 'streak',
    target: days,
    outfit,
    title: { de, en },
    description: { de: `${days} Tage in Folge dein Ziel erreicht`, en: `Reach your goal ${days} days in a row` },
  }
}

function goalAchievement(goals: number, outfit: OutfitId, de: string, en: string): Achievement {
  return {
    id: `goals-${goals}`,
    kind: 'goals',
    target: goals,
    outfit,
    title: { de, en },
    description: { de: `${goals} Mal dein Tagesziel erreicht`, en: `Reach your daily goal ${goals} times` },
  }
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first-sip',
    kind: 'logs',
    target: 1,
    outfit: 'scarf',
    title: { de: 'Erster Schluck', en: 'First sip' },
    description: { de: 'Dein erstes Getränk eingetragen', en: 'Log your first drink' },
  },
  streakAchievement(3, 'bow', 'Guter Start', 'Off to a good start'),
  streakAchievement(7, 'sunhat', 'Eine ganze Woche', 'A whole week'),
  streakAchievement(14, 'headphones', 'Zwei Wochen Flow', 'Two week flow'),
  streakAchievement(30, 'flower', 'Monatsstar', 'Month star'),
  streakAchievement(100, 'crown', 'Hasenkrone', 'Bunny royalty'),
  goalAchievement(10, 'glasses', 'Zehn volle Gläser', 'Ten full glasses'),
  goalAchievement(50, 'cape', 'Wasserprofi', 'Water pro'),
  goalAchievement(100, 'bandana', 'Hundert Mal Hopp', 'Hundred hops'),
  {
    id: 'variety-5',
    kind: 'variety',
    target: 5,
    outfit: 'beret',
    title: { de: 'Probierhase', en: 'Taste explorer' },
    description: { de: '5 verschiedene Getränke probiert', en: 'Try 5 different drinks' },
  },
]

/** Progress of every achievement, in list order. Streaks use the best streak so unlocks are never lost. */
export function evaluateAchievements(entries: DrinkEntry[], settings: Settings, today: Date): AchievementProgress[] {
  const active = activeEntries(entries)
  const values: Record<AchievementKind, number> = {
    logs: active.length,
    streak: streak(entries, settings, today).best,
    goals: goalDayKeys(entries, settings).length,
    variety: new Set(active.map((e) => e.drink)).size,
  }
  return ACHIEVEMENTS.map((a) => {
    const value = Math.min(values[a.kind], a.target)
    return { id: a.id, value, target: a.target, unlocked: value >= a.target }
  })
}

/** Outfits unlocked by the given progress, in list order. */
export function unlockedOutfits(progress: AchievementProgress[]): OutfitId[] {
  const unlocked = new Set(progress.filter((p) => p.unlocked).map((p) => p.id))
  return ACHIEVEMENTS.filter((a) => unlocked.has(a.id)).map((a) => a.outfit)
}

/** Ids unlocked in `next` that were not unlocked in `prev`, for "new outfit" toasts. */
export function newlyUnlocked(prev: AchievementProgress[], next: AchievementProgress[]): string[] {
  const before = new Set(prev.filter((p) => p.unlocked).map((p) => p.id))
  return next.filter((p) => p.unlocked && !before.has(p.id)).map((p) => p.id)
}

export function achievementById(id: string): Achievement | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id)
}
