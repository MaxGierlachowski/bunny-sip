import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native'
import Animated, { FadeIn, SlideInDown, useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Text } from './text'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  /** Sticky area under the content, e.g. the Save button. */
  footer?: ReactNode
  /** Spoken label of the backdrop that closes the sheet. */
  closeLabel?: string
}

/**
 * In-screen bottom sheet (28 dp top corners, grabber, backdrop tap and Android back close it). Built on
 * React Native's Modal, so it works on Android, iOS and web without extra native libraries.
 *
 * For a sheet that is its own route (the drink sheet), prefer an Expo Router screen with
 * `options={{ presentation: 'formSheet', sheetAllowedDetents: [0.6, 1], sheetGrabberVisible: true }}`
 * and render <SheetHeader> at its top.
 */
export function Sheet({ open, onOpenChange, title, description, children, footer, closeLabel = 'Close' }: Props) {
  const insets = useSafeAreaInsets()
  const reduceMotion = useReducedMotion()
  const close = () => onOpenChange(false)

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 justify-end">
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={close} className="absolute inset-0 bg-black/40" />
        <Animated.View
          entering={reduceMotion ? FadeIn.duration(200) : SlideInDown.springify().damping(20).stiffness(220)}
          accessibilityViewIsModal
          className="max-h-[90%] rounded-t-sheet bg-card"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <SheetHeader title={title} description={description} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 px-5 pb-2" bounces={false}>
            {children}
          </ScrollView>
          {footer && <View className="px-5 pt-3">{footer}</View>}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

/** Grabber, title and optional description, centred. Also for formSheet routes. */
export function SheetHeader({ title, description }: { title: string; description?: string }) {
  return (
    <View className="items-center gap-1 px-5 pt-3 pb-4">
      <View className="mb-2 h-1.5 w-10 rounded-full bg-input" accessibilityElementsHidden importantForAccessibility="no" />
      <Text variant="title" className="text-center text-[22px] leading-[28px]">
        {title}
      </Text>
      {description && (
        <Text variant="caption" className="text-center text-[15px] leading-[20px]">
          {description}
        </Text>
      )}
    </View>
  )
}
