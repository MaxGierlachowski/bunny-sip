import { ScrollView, View, type ScrollViewProps } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { EdgeFade } from './edge-fade'

/** Gap under the status bar; the fade fills exactly this gap, so it only touches content that was scrolled up. */
const GAP = 16

type Props = ScrollViewProps & { contentContainerClassName?: string }

/**
 * The scrolling body of a full screen. Pads below the status bar and lets the content slide under a soft
 * fade there, instead of running into the clock and battery icons.
 */
export function ScreenScroll({ contentContainerStyle, ...props }: Props) {
  const insets = useSafeAreaInsets()
  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        {...props}
        contentContainerStyle={[{ paddingTop: insets.top + GAP, paddingBottom: 32 }, contentContainerStyle]}
      />
      <EdgeFade solid={insets.top} fade={GAP} />
    </View>
  )
}
