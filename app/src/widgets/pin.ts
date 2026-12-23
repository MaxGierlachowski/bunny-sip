import { requestPinWidget } from 'react-native-android-widget'
import { quickAddUnlocked } from '@/features/plus/state'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { QUICK, SMALL } from './widgets'

/** Settings row: asks the launcher to pin the quick add widget (when unlocked) or the small one; explains the manual way otherwise. */
export async function addWidget() {
  const pinned = await requestPinWidget({ widgetName: quickAddUnlocked() ? QUICK : SMALL }).catch(() => false)
  if (!pinned) toast(t('Halte den Startbildschirm gedrückt und tippe auf Widgets, dort findest du Bunny Sip.', 'Long press your home screen and tap Widgets to find Bunny Sip.'))
}
