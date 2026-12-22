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
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { useColorScheme } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { Toaster } from '@/components/ui/toaster'
import { useHydrated } from '@/features/onboarding/use-hydrated'
import { AppServices } from '@/features/services'
import { useAnalytics } from '@/lib/analytics'
import { useApp } from '@/store'
import { useColorThemeVariables, useThemeColors, type ThemeColors } from '@/theme/colors'

// Modals and deep links always keep the tabs underneath.
export const unstable_settings = { anchor: '(tabs)' }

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
  const appHydrated = useHydrated(useApp)
  const analyticsHydrated = useHydrated(useAnalytics)
  const onboarded = useApp((s) => s.onboarded)
  const colors = useThemeColors()
  useColorThemeVariables()
  const dark = useColorScheme() === 'dark'
  const ready = (loaded || !!error) && appHydrated && analyticsHydrated

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined)
  }, [ready])

  if (!ready) return null

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <ThemeProvider value={navigationTheme(colors, dark)}>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          {/* First run only. The tabs redirect here until completeOnboarding(), then this screen goes away. */}
          <Stack.Protected guard={!onboarded}>
            <Stack.Screen name="onboarding/index" options={{ animation: 'fade' }} />
          </Stack.Protected>
          <Stack.Screen name="drink" options={sheetOptions(colors)} />
          <Stack.Screen name="entry/[id]" options={sheetOptions(colors)} />
          <Stack.Screen name="feedback" options={sheetOptions(colors)} />
          <Stack.Screen name="day/[key]" />
          <Stack.Screen name="plus" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
          <Stack.Screen name="box" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        </Stack>
        <AppServices />
        <Toaster />
      </ThemeProvider>
    </GestureHandlerRootView>
  )
}

/** Drink and edit sheets: native form sheet with 28 dp corners (Android bottom sheet, iOS sheet, a page on web). */
function sheetOptions(colors: ThemeColors) {
  return {
    presentation: 'formSheet' as const,
    sheetAllowedDetents: [0.92],
    sheetCornerRadius: 28,
    contentStyle: { backgroundColor: colors.card },
  }
}

function navigationTheme(colors: ThemeColors, dark: boolean) {
  const base = dark ? DarkTheme : DefaultTheme
  return {
    ...base,
    colors: { ...base.colors, primary: colors.primary, background: colors.background, card: colors.card, text: colors.foreground, border: colors.border },
  }
}
