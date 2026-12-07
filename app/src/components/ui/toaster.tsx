import { useColorScheme } from 'react-native'
import { Toaster as SonnerToaster } from 'sonner-native'
import { useThemeColors } from '@/theme/colors'

/** sonner-native Toaster in bunny style. Rendered once in the root layout. */
export function Toaster() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light'
  const colors = useThemeColors()
  return (
    <SonnerToaster
      theme={scheme}
      position="bottom-center"
      offset={96}
      swipeToDismissDirection="left"
      toastOptions={{
        style: { backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.border },
        titleStyle: { fontFamily: 'Nunito_700Bold', fontSize: 16, color: colors.foreground },
        descriptionStyle: { fontFamily: 'Nunito_400Regular', color: colors.mutedForeground },
        actionButtonStyle: { backgroundColor: colors.secondary, borderRadius: 14, paddingHorizontal: 14, minHeight: 40 },
        actionButtonTextStyle: { fontFamily: 'Nunito_800ExtraBold', color: colors.foreground },
      }}
    />
  )
}
