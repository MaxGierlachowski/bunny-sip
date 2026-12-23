import { AppState, Platform } from 'react-native'
import { requestWidgetUpdate } from 'react-native-android-widget'
import { quickAddUnlocked, usePlusStore } from '@/features/plus/state'
import { useApp } from '@/store'
import { widgetData } from './data'
import { QUICK, renderBunnySip, SMALL } from './widgets'

/** A widget drawn from the current store. */
export const drawWidget = (name: string, now = new Date()) => renderBunnySip(name, widgetData(useApp.getState(), quickAddUnlocked(now.getTime()), now))

/** Redraws every placed Bunny Sip widget. */
export async function refreshWidgets(): Promise<void> {
  if (Platform.OS !== 'android') return
  await Promise.all([SMALL, QUICK].map((widgetName) => requestWidgetUpdate({ widgetName, renderWidget: () => drawWidget(widgetName) }))).catch(
    () => undefined,
  )
}

/**
 * Keeps the widgets fresh while the app runs: after entries, settings (goal, cups) or Plus change, and when the app
 * returns (a new day). Android only; the launcher also asks every 30 minutes (updatePeriodMillis). Returns a cleanup.
 */
export function startWidgetUpdates(): () => void {
  if (Platform.OS !== 'android') return () => undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const soon = () => {
    clearTimeout(timer)
    timer = setTimeout(() => void refreshWidgets(), 500)
  }
  const offApp = useApp.subscribe((s, prev) => {
    if (s.entries !== prev.entries || s.settings !== prev.settings || s.store !== prev.store) soon()
  })
  const offPlus = usePlusStore.subscribe((s, prev) => s.device !== prev.device && soon())
  const offState = AppState.addEventListener('change', (state) => state === 'active' && soon())
  soon()
  return () => {
    clearTimeout(timer)
    offApp()
    offPlus()
    offState.remove()
  }
}
