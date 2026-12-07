import { router } from 'expo-router'
import { ChevronLeft } from 'lucide-react-native'
import { Children, Fragment, type ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button, Card, Separator, Text } from '@/components/ui'
import { t } from '@/lib/lang'

/** Scrolling screen with a large title; `back` adds a back button (stack screens). */
export function Screen({ title, subtitle, back, children }: { title: string; subtitle?: string; back?: boolean; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-6 px-5"
        contentContainerStyle={{ paddingTop: insets.top + (back ? 4 : 16), paddingBottom: insets.bottom + 40 }}
      >
        <View className="gap-1">
          {back && (
            <Button
              variant="ghost"
              size="icon"
              icon={ChevronLeft}
              accessibilityLabel={t('Zurück', 'Back')}
              className="-ml-3"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
            />
          )}
          <Text variant="display" className="text-[34px] leading-[40px]">
            {title}
          </Text>
          {subtitle && <Text className="text-muted-foreground">{subtitle}</Text>}
        </View>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

/** Titled group of list rows on a card, rows divided by hairlines. */
export function Section({ title, footer, children }: { title: string; footer?: string; children: ReactNode }) {
  const rows = Children.toArray(children).filter(Boolean)
  return (
    <View className="gap-2">
      <Text variant="caption" accessibilityRole="header" className="px-1 text-[13px] uppercase tracking-wider">
        {title}
      </Text>
      <Card className="gap-0 overflow-hidden p-0">
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 && <Separator className="ml-4" />}
            {row}
          </Fragment>
        ))}
      </Card>
      {footer && <Text variant="caption" className="px-1">{footer}</Text>}
    </View>
  )
}

/** Padded block inside a Section for content that is not a ListRow (stepper, chips, buttons). */
export function Block({ children, className }: { children: ReactNode; className?: string }) {
  return <View className={`gap-3 px-4 py-4 ${className ?? ''}`}>{children}</View>
}

/** Minutes after midnight -> "07:30". */
export const formatClock = (minutes: number) => {
  const m = ((minutes % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** "heute, 14:32" / "7.12., 14:32" (German) or "today, 14:32" / "12/7, 14:32". */
export function formatWhen(iso: string, now = new Date()) {
  const d = new Date(iso)
  const clock = formatClock(d.getHours() * 60 + d.getMinutes())
  if (d.toDateString() === now.toDateString()) return `${t('heute', 'today')}, ${clock}`
  return `${t(`${d.getDate()}.${d.getMonth() + 1}.`, `${d.getMonth() + 1}/${d.getDate()}`)}, ${clock}`
}
