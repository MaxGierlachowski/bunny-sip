import type { WidgetTaskHandlerProps } from 'react-native-android-widget'
import { quickAddUnlocked, usePlusStore } from '@/features/plus/state'
import { track } from '@/lib/analytics'
import { syncNow } from '@/lib/sync'
import { useApp, whenHydrated } from '@/store'
import { drawWidget, refreshWidgets } from './update'
import { ADD_CUP } from './widgets'

/** Resolves once the Plus cache is loaded, so a headless start never mistakes a subscriber for a free user. */
function plusHydrated(): Promise<void> {
  if (usePlusStore.persist.hasHydrated()) return Promise.resolve()
  return new Promise((resolve) => {
    const off = usePlusStore.persist.onFinishHydration(() => {
      off()
      resolve()
    })
  })
}

/**
 * Runs for every widget event, also headless when the app is killed (registered in ./index.ts). A tapped cup logs
 * the drink when quick add is unlocked (checked again here, a stale widget may still show cups), redraws all widgets and
 * tries a sync; without a connection the next app start pushes the entry.
 */
export async function widgetTaskHandler({ widgetInfo, widgetAction, clickAction, clickActionData, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_DELETED') return
  await Promise.all([whenHydrated(), plusHydrated()])
  const cup = useApp.getState().settings.cups.find((c) => c.id === clickActionData?.cupId)
  if (widgetAction === 'WIDGET_CLICK' && clickAction === ADD_CUP && cup && quickAddUnlocked()) {
    useApp.getState().logDrink({ drink: cup.drink, amountMl: cup.amountMl })
    track('drink_logged', { source: 'widget' })
    await refreshWidgets()
    await syncNow().catch(() => false)
    return
  }
  renderWidget(drawWidget(widgetInfo.widgetName))
}
