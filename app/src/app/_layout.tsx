import '../global.css'

// Per-weight imports, so only these seven font files are bundled.
import { Fredoka_500Medium } from '@expo-google-fonts/fredoka/500Medium'
import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold'
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold'
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular'
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold'
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold'
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { Toaster } from '@/components/ui/toaster'
import { useThemeColors } from '@/theme/colors'

SplashScreen.preventAutoHideAsync().catch(() => undefined)
SplashScreen.setOptions({ fade: true, duration: 250 })

// Each weight is its own family; the names are used by the font-* classes in global.css.
const fonts = {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Fredoka_500Medium,
  Fredoka_600SemiBold,
  Fredoka_700Bold,
}

export default function RootLayout() {
  const [loaded, error] = useFonts(fonts)
  const colors = useThemeColors()
  const ready = loaded || !!error

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined)
  }, [ready])

  if (!ready) return null

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
      <Toaster />
    </GestureHandlerRootView>
  )
}
