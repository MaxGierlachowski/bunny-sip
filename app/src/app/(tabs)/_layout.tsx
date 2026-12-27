import { NativeTabs } from 'expo-router/native-tabs'
import { View } from 'react-native'
import { OnboardingGate } from '@/features/onboarding/gate'
import { UpdateBanner, useUpdateBannerSpace } from '@/features/settings/update-banner'
import { t } from '@/lib/lang'
import { useThemeColors } from '@/theme/colors'

/** Five native tabs (Liquid Glass on iOS, Material 3 navigation bar on Android). Web uses _layout.web.tsx. */
export default function TabsLayout() {
  const colors = useThemeColors()
  const content = { backgroundColor: colors.background, paddingBottom: useUpdateBannerSpace() }
  return (
    <OnboardingGate>
      <View style={{ flex: 1 }}>
        <NativeTabs
          backgroundColor={colors.card}
          tintColor={colors.foreground}
          iconColor={{ default: colors.mutedForeground, selected: colors.foreground }}
          indicatorColor={colors.secondary}
          rippleColor={colors.secondary}
          labelStyle={{ default: { color: colors.mutedForeground }, selected: { color: colors.foreground } }}
          labelVisibilityMode="labeled"
        >
          <NativeTabs.Trigger name="index" contentStyle={content}>
            <NativeTabs.Trigger.Icon sf={{ default: 'drop', selected: 'drop.fill' }} md="water_drop" />
            <NativeTabs.Trigger.Label>{t('Heute', 'Today')}</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="history" contentStyle={content}>
            <NativeTabs.Trigger.Icon sf={{ default: 'chart.bar', selected: 'chart.bar.fill' }} md="bar_chart" />
            <NativeTabs.Trigger.Label>{t('Verlauf', 'History')}</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="friends" contentStyle={content}>
            <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} md="group" />
            <NativeTabs.Trigger.Label>{t('Freunde', 'Friends')}</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="burrow" contentStyle={content}>
            <NativeTabs.Trigger.Icon sf={{ default: 'hare', selected: 'hare.fill' }} md="cruelty_free" />
            <NativeTabs.Trigger.Label>{t('Hasenbau', 'Burrow')}</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="settings" contentStyle={content}>
            <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
            <NativeTabs.Trigger.Label>{t('Einstellungen', 'Settings')}</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
        </NativeTabs>
        <UpdateBanner />
      </View>
    </OnboardingGate>
  )
}
