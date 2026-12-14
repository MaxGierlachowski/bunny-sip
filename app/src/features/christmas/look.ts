import { christmasLook, dayKey, isChristmas, type BunnyStatus } from '@shared/index.ts'
import { t } from '@/lib/lang'
import { useApp } from '@/store'

/** Christmas state for a screen: the season (shop items) and the look (palette, snow, lights), which can be turned off. */
export function useChristmas(now: Date) {
  const dayStart = useApp((s) => s.settings.dayStart)
  const enabled = useApp((s) => s.settings.christmasLook)
  const key = dayKey(now, dayStart)
  return { dayKey: key, season: isChristmas(key), look: christmasLook({ christmasLook: enabled }, key) }
}

/** The Christmas scene replaces the default meadow during the look; a scene the user picked stays. */
export const christmasScene = (scene: string | null | undefined) => (!scene || scene === 'meadow' ? 'christmas' : scene)

/** Greeting on Heute in the Christmas look. */
export function christmasGreeting(now: Date) {
  const month = now.getMonth() + 1
  const day = now.getDate()
  if (month === 1) return t('Frohes neues Jahr!', 'Happy New Year!')
  if (day < 24) return t('Fröhlichen Advent!', 'Happy Advent!')
  if (day <= 26) return t('Frohe Weihnachten!', 'Merry Christmas!')
  return t('Schöne Feiertage!', 'Happy holidays!')
}

/** Mood line in the Christmas look; only the happy mood changes, the others still tell how the bunny is. */
export const christmasMood = (status: BunnyStatus, name: string) =>
  status === 'happy' ? t(`${name} ist in Weihnachtsstimmung.`, `${name} is in a festive mood.`) : null
