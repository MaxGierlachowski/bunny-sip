import { Check, TreePine } from 'lucide-react-native'
import { Pressable, useColorScheme, View } from 'react-native'
import { COLOR_THEMES, type ColorTheme } from '@shared/index.ts'
import { Icon, ListRow, Text } from '@/components/ui'
import { useChristmas } from '@/features/christmas/look'
import { useNow } from '@/features/today/use-now'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import { useApp } from '@/store'
import { themeOf, themes } from '@/theme/colors'
import { Section } from './parts'

const NAMES: Record<ColorTheme, () => string> = {
  erdbeere: () => t('Erdbeere', 'Strawberry'),
  lavendel: () => t('Lavendel', 'Lavender'),
  salbei: () => t('Salbei', 'Sage'),
  pfirsich: () => t('Pfirsich', 'Peach'),
}

/** Colour theme picker (free for everyone) and, in season, the Christmas look switch. */
export function ThemeSection() {
  const theme = themeOf(useApp((s) => s.settings.colorTheme))
  const christmasLook = useApp((s) => s.settings.christmasLook ?? true)
  const updateSettings = useApp((s) => s.updateSettings)
  const { season } = useChristmas(useNow())
  const pick = (colorTheme: ColorTheme) => {
    haptic.select()
    updateSettings({ colorTheme })
  }
  return (
    <Section
      title={t('Farbthema', 'Colour theme')}
      footer={t('Gratis für alle. Hell und Dunkel folgen deinem System, jedes Thema hat beide.', 'Free for everyone. Light and dark follow your system, every theme has both.')}
    >
      <View accessibilityRole="radiogroup" accessibilityLabel={t('Farbthema', 'Colour theme')} className="flex-row justify-between gap-1 px-4 py-4">
        {COLOR_THEMES.map((id) => (
          <Swatch key={id} theme={id} selected={id === theme} onPress={() => pick(id)} />
        ))}
      </View>
      {season && (
        <ListRow
          icon={TreePine}
          iconColor="pine"
          title={t('Weihnachtslook', 'Christmas look')}
          subtitle={t('Schnee, Lichterkette und Beerenrot bis zum 6. Januar', 'Snow, fairy lights and berry red until 6 January')}
          toggle={{ value: christmasLook, onValueChange: (value) => updateSettings({ christmasLook: value }) }}
        />
      )}
    </Section>
  )
}

/** A tiny screen in the theme's colours: background, a dot, a card with two lines and a button. */
function Swatch({ theme, selected, onPress }: { theme: ColorTheme; selected: boolean; onPress: () => void }) {
  const c = themes[theme][useColorScheme() === 'dark' ? 'dark' : 'light']
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={NAMES[theme]()} onPress={onPress} className="items-center gap-2">
      <View
        className="h-28 w-[76px] gap-[7px] rounded-[18px] px-2 py-2.5"
        style={{ backgroundColor: c.background, borderWidth: selected ? 3 : 2, borderColor: selected ? c.primary : c.border }}
      >
        <View className="size-[22px] rounded-full" style={{ backgroundColor: c.secondary }} />
        <View className="gap-1 rounded-lg p-1.5" style={{ backgroundColor: c.card }}>
          <View className="h-[5px] w-4/5 rounded-full opacity-75" style={{ backgroundColor: c.foreground }} />
          <View className="h-1 w-[55%] rounded-full opacity-60" style={{ backgroundColor: c.mutedForeground }} />
        </View>
        <View className="mt-auto h-4 rounded-full" style={{ backgroundColor: c.primary }} />
        {selected && (
          <View className="absolute -right-[7px] -top-[7px] size-6 items-center justify-center rounded-full border-2 border-card" style={{ backgroundColor: c.primary }}>
            <Icon as={Check} size={14} strokeWidth={3} color={c.primaryForeground} />
          </View>
        )}
      </View>
      <Text className={selected ? 'font-sans-extrabold text-[14px] leading-[18px]' : 'font-sans-bold text-[14px] leading-[18px]'}>{NAMES[theme]()}</Text>
    </Pressable>
  )
}
