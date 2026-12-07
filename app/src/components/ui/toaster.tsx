import { Droplet } from 'lucide-react-native'
import { useColorScheme } from 'react-native'
import { Toaster as SonnerToaster } from 'sonner-native'
import { useThemeColors } from '@/theme/colors'
import { Icon } from './icon'

/**
 * sonner-native Toaster in bunny style: a card at the bottom, message and Undo button on one row.
 * Rendered once in the root layout. Show toasts with `toast()` / `undoToast()` from '@/lib/toast'.
 */
export function Toaster() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light'
  const colors = useThemeColors()
  return (
    <SonnerToaster
      theme={scheme}
      position="bottom-center"
      offset={96}
      gap={8}
      swipeToDismissDirection="left"
      icons={{ info: <Icon as={Droplet} color="waterDeep" size={20} /> }}
      toastOptions={{
        style: { backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.border, paddingVertical: 10, paddingLeft: 16, paddingRight: 10 },
        toastContentStyle: { gap: 12, alignItems: 'center' },
        textContainerStyle: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 6 },
        titleStyle: { fontFamily: 'Nunito_700Bold', fontSize: 16, lineHeight: 22, color: colors.foreground, flexShrink: 1 },
        descriptionStyle: { fontFamily: 'Nunito_400Regular', color: colors.mutedForeground },
        buttonsStyle: { marginTop: 0 },
        actionButtonStyle: { backgroundColor: colors.secondary, borderWidth: 0, borderRadius: 14, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' },
        actionButtonTextStyle: { fontFamily: 'Nunito_800ExtraBold', fontSize: 15, color: colors.foreground },
      }}
    />
  )
}
