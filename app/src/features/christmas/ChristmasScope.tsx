import type { ReactNode } from 'react'
import { useColorScheme } from 'react-native'
import { ScopedVariables } from 'uniwind'
import { useNow } from '@/features/today/use-now'
import { ChristmasContext, christmasVariables } from '@/theme/colors'
import { useChristmas } from './look'

/** Paints a screen in the Christmas palette (CSS variables and useThemeColors) over the user's colour theme, in season. */
export function ChristmasScope({ children }: { children: ReactNode }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light'
  if (!useChristmas(useNow()).look) return children
  return (
    <ScopedVariables variables={christmasVariables[scheme]}>
      <ChristmasContext.Provider value>{children}</ChristmasContext.Provider>
    </ScopedVariables>
  )
}
