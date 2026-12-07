import * as Haptics from 'expo-haptics'
import { Platform } from 'react-native'

/**
 * Haptic feedback with the meanings from docs/research/02-ui-guidelines.md section 2:
 * tap = a drink was logged or a button pressed, select = a value ticked (stepper, chip),
 * success = daily goal reached. Never on scroll. Failures are ignored and web is a no-op.
 * Settings can switch haptics off with setHapticsEnabled(false).
 */
let enabled = true

export function setHapticsEnabled(value: boolean) {
  enabled = value
}

const run = (feedback: () => Promise<void>) => {
  if (!enabled || Platform.OS === 'web') return
  feedback().catch(() => undefined)
}

export const haptic = {
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  select: () => run(() => Haptics.selectionAsync()),
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
}

export type HapticKind = keyof typeof haptic
