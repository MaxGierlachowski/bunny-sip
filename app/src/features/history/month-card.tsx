import { router } from 'expo-router'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { MonthCalendar } from '@/components/charts/MonthCalendar'
import { Button, Card, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { keyDate, locale } from '@/features/today/format'

/** Month grid with a carrot on every goal day. Tapping a past day opens it. */
export function MonthCard({ goalDays, today }: { goalDays: string[]; today: string }) {
  const [offset, setOffset] = useState(0)
  const base = keyDate(today)
  const month = new Date(base.getFullYear(), base.getMonth() + offset, 1)
  const title = month.toLocaleDateString(locale, { month: 'long', year: 'numeric' })
  const prefix = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`
  const hits = goalDays.filter((k) => k.startsWith(prefix)).length

  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-2">
        <Button variant="secondary" size="icon" icon={ChevronLeft} accessibilityLabel={t('Vorheriger Monat', 'Previous month')} onPress={() => setOffset((o) => o - 1)} haptic="select" />
        <View className="flex-1 items-center">
          <Text variant="headline" accessibilityRole="header" className="text-center">
            {title}
          </Text>
          <Text variant="caption" className="text-center">
            {t(`${hits} Karotten-Tage`, `${hits} carrot days`)}
          </Text>
        </View>
        <Button
          variant="secondary"
          size="icon"
          icon={ChevronRight}
          accessibilityLabel={t('Nächster Monat', 'Next month')}
          onPress={() => setOffset((o) => Math.min(0, o + 1))}
          disabled={offset === 0}
          haptic="select"
        />
      </View>
      <MonthCalendar
        month={month}
        goalDays={goalDays}
        today={today}
        locale={locale}
        // Reaches into the card padding, so the 7 day cells stay 48 dp wide on a 393 dp phone.
        className="-mx-3"
        onPressDay={(key) => key <= today && router.push({ pathname: '/day/[key]', params: { key } })}
      />
    </Card>
  )
}
