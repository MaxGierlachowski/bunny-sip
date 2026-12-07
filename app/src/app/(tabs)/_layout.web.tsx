import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui'
import { ChartColumn, Droplet, Rabbit, Settings, Users, type LucideIcon } from 'lucide-react-native'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, Text } from '@/components/ui'
import { OnboardingGate } from '@/features/onboarding/gate'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'

/**
 * Web has no system tab bar: the same five tabs as a bunny styled bottom bar. The slot takes the remaining height
 * (it grows to its content by default, which pushed the bar off screen) and nothing may be wider than the window.
 */
export default function TabsLayout() {
  const insets = useSafeAreaInsets()
  return (
    <OnboardingGate>
      <Tabs className="flex-1 overflow-hidden">
        <TabSlot style={{ flex: 1, minHeight: 0, minWidth: 0 }} />
        <TabList asChild>
          <View className="w-full flex-row border-t border-border bg-card px-2 pt-1.5" style={{ paddingBottom: insets.bottom + 6 }}>
            <TabTrigger name="index" href="/" asChild>
              <TabButton icon={Droplet} label={t('Heute', 'Today')} />
            </TabTrigger>
            <TabTrigger name="history" href="/history" asChild>
              <TabButton icon={ChartColumn} label={t('Verlauf', 'History')} />
            </TabTrigger>
            <TabTrigger name="friends" href="/friends" asChild>
              <TabButton icon={Users} label={t('Freunde', 'Friends')} />
            </TabTrigger>
            <TabTrigger name="burrow" href="/burrow" asChild>
              <TabButton icon={Rabbit} label={t('Hasenbau', 'Burrow')} />
            </TabTrigger>
            <TabTrigger name="settings" href="/settings" asChild>
              <TabButton icon={Settings} label={t('Einstellungen', 'Settings')} />
            </TabTrigger>
          </View>
        </TabList>
      </Tabs>
    </OnboardingGate>
  )
}

function TabButton({ icon, label, isFocused, style, ...props }: Omit<TabTriggerSlotProps, 'ref'> & { icon: LucideIcon; label: string }) {
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      aria-selected={!!isFocused}
      accessibilityLabel={label}
      // TabTrigger passes a row layout; each tab stacks icon and label.
      style={[style as object, { flexDirection: 'column', justifyContent: 'center' }]}
      className="min-h-14 min-w-0 flex-1 items-center gap-1"
    >
      <View className={cn('h-8 w-16 items-center justify-center rounded-full', isFocused && 'bg-secondary')}>
        <Icon as={icon} size={22} color={isFocused ? 'foreground' : 'mutedForeground'} strokeWidth={isFocused ? 2.5 : 2} />
      </View>
      <Text variant="caption" numberOfLines={1} className={cn('text-[12px] leading-[15px]', isFocused && 'font-sans-extrabold text-foreground')}>
        {label}
      </Text>
    </Pressable>
  )
}
