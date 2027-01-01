import { X } from 'lucide-react-native'
import { useContext, useEffect, useState, type ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useColorScheme, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native'
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler'
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { ScopedVariables } from 'uniwind'
import { create } from 'zustand'
import { ChristmasContext, christmasVariables } from '@/theme/colors'
import { Icon } from './icon'
import { Text } from './text'

/** How many sheets are on screen; the update prompt waits until there are none. */
export const useOpenSheets = create<number>()(() => 0)

/** Closes the sheet with its slide out; `after` runs once it is gone. */
const NO_VARIABLES = {}

export type CloseSheet = (after?: () => void) => void
type Slot = ReactNode | ((close: CloseSheet) => ReactNode)

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  /** Content; pass a function to get `close` for buttons that should slide the sheet away. */
  children: Slot
  /** Sticky area under the content, e.g. the Save button. Same function form as children. */
  footer?: Slot
  /** Spoken label of the backdrop (and the X) that closes the sheet. */
  closeLabel?: string
  /** Shows an X in the top right corner too. */
  closeButton?: boolean
}

// The iOS sheet curve: quick start, long soft landing, no bounce.
const OPEN = { duration: 380, easing: Easing.bezier(0.32, 0.72, 0, 1) }
const CLOSE = { duration: 240, easing: Easing.bezier(0.32, 0.72, 0, 1) }

/**
 * In-screen bottom sheet: slides up on a smooth curve, drag the grabber down (or tap the backdrop, or Android back)
 * to close, slides away before it unmounts. Built on React Native's Modal, so it works everywhere without extra
 * native libraries. Sheets rendered only while open (`{open && <MySheet/>}`) should close through `close`
 * (function children or footer) so the slide out can play before the parent removes them.
 */
export function Sheet({ open, onOpenChange, title, description, children, footer, closeLabel = 'Close', closeButton }: Props) {
  const insets = useSafeAreaInsets()
  const reduceMotion = useReducedMotion()
  const window = useWindowDimensions()
  const [visible, setVisible] = useState(open)
  const shown = useSharedValue(0)
  const height = useSharedValue(window.height)
  const drag = useSharedValue(0)
  // Whether the open sheet has been measured; the slide in starts from its first layout.
  const laidOut = useSharedValue(false)

  if (open && !visible) setVisible(true)

  useEffect(() => {
    if (!visible) return
    useOpenSheets.setState((n) => n + 1)
    return () => useOpenSheets.setState((n) => n - 1)
  }, [visible])

  const finishClose = () => {
    laidOut.set(false)
    setVisible(false)
  }

  const slideOut = (then: () => void) => {
    shown.set(withTiming(0, reduceMotion ? { duration: 150 } : CLOSE, (done) => done && scheduleOnRN(then)))
  }

  const slideIn = () => {
    drag.set(0)
    shown.set(withTiming(1, reduceMotion ? { duration: 150 } : OPEN))
  }

  // Closed from outside (open became false): slide away, then unmount the modal. Reopened while sliding away: come back.
  useEffect(() => {
    if (!open && visible) slideOut(finishClose)
    if (open && laidOut.get()) slideIn()
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const close: CloseSheet = (after) => {
    slideOut(() => {
      onOpenChange(false)
      finishClose()
      after?.()
    })
  }

  // Start the slide once the real height is known, so the first frame is already off screen.
  const onLayout = (e: LayoutChangeEvent) => {
    height.set(e.nativeEvent.layout.height)
    if (laidOut.get()) return
    laidOut.set(true)
    if (open) slideIn()
  }

  // Drag the header down to close; a short or slow drag springs back.
  const pan = usePanGesture({
    onUpdate: (e) => {
      drag.set(e.translationY > 0 ? e.translationY : e.translationY / 6)
    },
    onDeactivate: (e) => {
      if (e.translationY > height.get() * 0.25 || e.velocityY > 900) scheduleOnRN(close)
      else drag.set(withSpring(0, { damping: 22, stiffness: 260 }))
    },
  })

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: reduceMotion ? 0 : (1 - shown.get()) * height.get() + drag.get() }],
    opacity: reduceMotion ? shown.get() : 1,
  }))
  const backdropStyle = useAnimatedStyle(() => ({ opacity: shown.get() }))
  const render = (slot: Slot) => (typeof slot === 'function' ? slot(close) : slot)
  // The modal renders outside the screen, so a sheet opened in the Christmas look takes its palette along.
  const christmas = useContext(ChristmasContext)
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light'

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => close()}>
      <ScopedVariables variables={christmas ? christmasVariables[scheme] : NO_VARIABLES}>
        <GestureHandlerRootView style={styles.fill}>
          <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={styles.fill} className="justify-end">
            <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
              <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={() => close()} className="flex-1 bg-black/40" />
            </Animated.View>
            <Animated.View
              onLayout={onLayout}
              accessibilityViewIsModal
              className="max-h-[90%] rounded-t-sheet bg-card"
              style={[{ paddingBottom: insets.bottom + 16 }, sheetStyle]}
            >
              <GestureDetector gesture={pan}>
                <View>
                  <SheetHeader title={title} description={description} />
                </View>
              </GestureDetector>
              {closeButton && (
                <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={() => close()} className="absolute top-3 right-2 size-12 items-center justify-center">
                  <Icon as={X} size={22} />
                </Pressable>
              )}
              <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 px-5 pb-2" bounces={false}>
                {render(children)}
              </ScrollView>
              {footer && <View className="px-5 pt-3">{render(footer)}</View>}
            </Animated.View>
          </KeyboardAvoidingView>
        </GestureHandlerRootView>
      </ScopedVariables>
    </Modal>
  )
}

/**
 * Root of a formSheet route: header, scrolling content, sticky footer. It must not be collapsable: otherwise its
 * children are flattened into the native sheet, and iOS stretches the ScrollView over the header and footer.
 */
export function SheetPage({ children }: { children: ReactNode }) {
  return (
    <View collapsable={false} className="flex-1 bg-card">
      {children}
    </View>
  )
}

/** Grabber, title and optional description, centred. Also for formSheet routes. */
export function SheetHeader({ title, description }: { title: string; description?: string }) {
  return (
    <View className="items-center gap-1 px-5 pt-3 pb-4">
      <View className="mb-2 h-1.5 w-10 rounded-full bg-input" aria-hidden />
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

const styles = StyleSheet.create({ fill: { flex: 1 } })
