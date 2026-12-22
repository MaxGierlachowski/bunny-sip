import { AccessibilityInfo } from 'react-native'
import { dayKey, todayStats, type DrinkEntry, type DrinkId } from '@shared/index.ts'
import { track } from '@/lib/analytics'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import { toast, undoToast } from '@/lib/toast'
import { useApp } from '@/store'
import { entryTitle, keyDate, shortDate, volumeLabel } from './format'

const undoLabel = () => t('Rückgängig', 'Undo')

// One undo toast at a time: a new log replaces the previous toast (older drinks stay undoable in the list).
let lastToast: string | number | undefined
function showUndo(message: string, onUndo: () => void) {
  if (lastToast !== undefined) toast.dismiss(lastToast)
  lastToast = undoToast(message, onUndo, { undoLabel: undoLabel() })
}

/**
 * Logs a drink with a light haptic and an 8 s undo toast. Undo deletes the entry (a tombstone, so it syncs).
 * Screen readers hear the new total.
 */
export function logWithUndo(input: { drink: DrinkId; amountMl: number; loggedAt?: Date }): DrinkEntry {
  const { logDrink, settings } = useApp.getState()
  const entry = logDrink(input)
  track('drink_logged', { source: 'app' })
  haptic.tap()

  const title = entryTitle(entry.amountMl, entry.drink, settings.units)
  const day = dayKey(new Date(entry.loggedAt), settings.dayStart)
  const isToday = day === dayKey(new Date(), settings.dayStart)
  const message = isToday ? t(`${title} getrunken`, `Added ${title}`) : t(`${title} am ${shortDate(keyDate(day))} nachgetragen`, `Added ${title} on ${shortDate(keyDate(day))}`)
  showUndo(message, () => useApp.getState().deleteEntry(entry.id))

  if (isToday) {
    const stats = todayStats(useApp.getState().entries, settings, new Date())
    const total = `${volumeLabel(stats.drankMl, settings.units)} / ${volumeLabel(stats.goalMl, settings.units)}`
    AccessibilityInfo.announceForAccessibility(t(`Eingetragen. ${total}.`, `Added. ${total}.`))
  }
  return entry
}

/** Deletes an entry (no confirmation) and offers undo, which restores it. */
export function deleteWithUndo(entry: DrinkEntry) {
  const { deleteEntry, settings } = useApp.getState()
  deleteEntry(entry.id)
  haptic.tap()
  const title = entryTitle(entry.amountMl, entry.drink, settings.units)
  showUndo(t(`${title} gelöscht`, `Deleted ${title}`), () => useApp.getState().restoreEntry(entry.id))
}
