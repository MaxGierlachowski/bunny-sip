import { drinkInfo, todayStats, toDisplay, type ColorTheme, type Cup } from '@shared/index.ts'
import { amountLabel, entryTitle, locale } from '@/features/today/format'
import { t } from '@/lib/lang'
import type { AppState } from '@/store'
import { themeOf } from '@/theme/colors'

/** What both home screen widgets show, from the store. Pure, so tests and the headless task share it. */
export type WidgetData = {
  /** "1.050 ml" */
  amount: string
  /** "von 2.000 ml" */
  goal: string
  /** 0 to 100 */
  percent: number
  /** The first three favourite cups, as on Heute. */
  cups: (Cup & { label: string; icon: string; tint: string; a11y: string })[]
  /** Without quick add (quickAddUnlocked) the widget shows the locked preview. */
  locked: boolean
  /** The colour theme from Settings, so the widget matches the app. */
  theme: ColorTheme
}

export function widgetData({ entries, settings }: Pick<AppState, 'entries' | 'settings'>, unlocked: boolean, now = new Date()): WidgetData {
  const today = todayStats(entries, settings, now)
  const goal = amountLabel(today.goalMl, settings.units)
  return {
    amount: amountLabel(today.drankMl, settings.units),
    goal: t(`von ${goal}`, `of ${goal}`),
    percent: Math.round(today.progress * 100),
    cups: settings.cups.slice(0, 3).map((cup) => ({
      ...cup,
      label: toDisplay(cup.amountMl, settings.units).toLocaleString(locale),
      icon: drinkInfo(cup.drink).icon,
      tint: `${drinkInfo(cup.drink).color}40`,
      a11y: t(`${entryTitle(cup.amountMl, cup.drink, settings.units)} eintragen`, `Add ${entryTitle(cup.amountMl, cup.drink, settings.units)}`),
    })),
    locked: !unlocked,
    theme: themeOf(settings.colorTheme),
  }
}
