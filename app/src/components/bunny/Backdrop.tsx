import { StyleSheet, useColorScheme, View, type StyleProp, type ViewStyle } from 'react-native'
import { Image } from 'expo-image'
import { EdgeFade } from '@/components/ui/edge-fade'
import { sceneArt } from './art'

type Props = { id: string | null | undefined; style?: StyleProp<ViewStyle> }

/** A painted landscape behind the Today hero, melting into the screen at the top and bottom. Meadow by default. */
export function Backdrop({ id, style }: Props) {
  const dark = useColorScheme() === 'dark'
  return (
    <View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, style]}>
      <Image source={sceneArt[id ?? ''] ?? sceneArt.meadow} style={[StyleSheet.absoluteFill, { opacity: dark ? 0.5 : 0.9 }]} contentFit="cover" contentPosition={{ left: '50%', top: '70%' }} />
      <EdgeFade edge="top" fade={90} />
      <EdgeFade edge="bottom" fade={90} />
    </View>
  )
}
