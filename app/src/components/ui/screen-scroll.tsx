import { useState, type ReactNode } from 'react'
import { Animated, Platform, View, type ScrollViewProps } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { ChevronLeft } from 'lucide-react-native'
import { t } from '@/lib/lang'
import { Button } from './button'
import { EdgeFade } from './edge-fade'
import { Text } from './text'

/** Height of the fixed bar under the status bar. */
const BAR = 52

type Props = ScrollViewProps & {
  contentContainerClassName?: string
  title: string
  /** Small line above the large title, e.g. today's date. */
  eyebrow?: string
  subtitle?: string
  /** Stays on the right of the bar, e.g. the coin balance. */
  action?: ReactNode
  /** Shows a back button in the bar. */
  back?: boolean
  titleVariant?: 'display' | 'title'
  /** Fixed decoration under the status bar, e.g. the Christmas fairy lights; the content starts below it. */
  above?: ReactNode
}

/**
 * A full screen with a fixed header. The large title scrolls away with the content and hands over to a small
 * title in the bar, which turns solid and fades the content softly underneath.
 */
export function ScreenScroll({ title, eyebrow, above, subtitle, action, back, titleVariant = 'display', onScroll, contentContainerStyle, children, ...props }: Props) {
  const insets = useSafeAreaInsets()
  const [y] = useState(() => new Animated.Value(0))
  const [headerHeight, setHeaderHeight] = useState(60)
  const [aboveHeight, setAboveHeight] = useState(0)
  const top = insets.top + (above ? aboveHeight : 0)

  // 0 to 1 while the offset passes the given share of the large header.
  const progress = (from: number, to: number) =>
    y.interpolate({ inputRange: [headerHeight * from, headerHeight * to + 1], outputRange: [0, 1], extrapolate: 'clamp' })
  const fadeOut = y.interpolate({ inputRange: [0, headerHeight * 0.6 + 1], outputRange: [1, 0], extrapolate: 'clamp' })

  return (
    <View className="flex-1 bg-background">
      <Animated.ScrollView
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        {...props}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: Platform.OS !== 'web', listener: onScroll })}
        contentContainerStyle={[{ paddingTop: top + (back ? BAR : 4), paddingBottom: 32 }, contentContainerStyle]}
      >
        <Animated.View style={{ opacity: fadeOut, gap: 4 }} onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}>
          {eyebrow && (
            <Text variant="caption" className="uppercase tracking-wider">
              {eyebrow}
            </Text>
          )}
          {/* Room for the action in the bar; an eyebrow line moves the title below most of it. */}
          <Text variant={titleVariant} className={action && !back ? (eyebrow ? 'pr-20' : 'pr-32') : undefined}>
            {title}
          </Text>
          {subtitle && <Text className="text-muted-foreground">{subtitle}</Text>}
        </Animated.View>
        {children}
      </Animated.ScrollView>

      <View pointerEvents="box-none" className="absolute inset-x-0 top-0">
        <View pointerEvents="none" className="bg-background" style={{ height: insets.top }} />
        {above && (
          <View pointerEvents="none" className="bg-background" onLayout={(e) => setAboveHeight(e.nativeEvent.layout.height)}>
            {above}
          </View>
        )}
        <Animated.View pointerEvents="none" style={{ opacity: progress(0.3, 0.6), position: 'absolute', left: 0, right: 0, top }}>
          <View className="bg-background" style={{ height: BAR }} />
          <EdgeFade fade={16} style={{ position: 'relative' }} />
        </Animated.View>
        <View pointerEvents="box-none" className="flex-row items-center gap-1 px-5" style={{ height: BAR }}>
          {back && (
            <Button
              variant="ghost"
              size="icon"
              icon={ChevronLeft}
              accessibilityLabel={t('Zurück', 'Back')}
              className="-ml-3"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            />
          )}
          <Animated.View pointerEvents="none" style={{ opacity: progress(0.5, 0.9), flex: 1 }} aria-hidden>
            <Text numberOfLines={1} className="font-display text-[20px] leading-[26px]">
              {title}
            </Text>
          </Animated.View>
          {action}
        </View>
      </View>
    </View>
  )
}
