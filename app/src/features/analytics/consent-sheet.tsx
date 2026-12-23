import { useRef } from 'react'
import { Linking, Pressable, View } from 'react-native'
import { Button, Sheet, Text } from '@/components/ui'
import { PRIVACY_URL } from '@/features/plus/legal'
import { analyticsAvailable, useAnalytics } from '@/lib/analytics'
import { PURCHASES } from '@/lib/flags'
import { t } from '@/lib/lang'
import { useApp } from '@/store'

/** Asks once whether usage data may be sent. Both answers are equally easy; closing the sheet counts as no. */
export function ConsentSheet() {
  const consent = useAnalytics((s) => s.consent)
  const setConsent = useAnalytics((s) => s.setConsent)
  const agreed = useRef(false)
  const name = useApp((s) => s.settings.bunnyName) || 'Hops'
  if (!analyticsAvailable || consent !== null) return null
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && setConsent(agreed.current)}
      title={t(`Hilfst du ${name} beim Besserwerden?`, `Help ${name} get better?`)}
      closeLabel={t('Schließen', 'Close')}
      footer={(close) => (
        <View className="flex-row gap-3">
          <Button variant="secondary" className="flex-1" onPress={() => close()}>
            {t('Nein, danke', 'No, thanks')}
          </Button>
          <Button
            variant="secondary"
            className="flex-1"
            onPress={() => {
              agreed.current = true
              close()
            }}
          >
            {t('Ja, gern', 'Yes, sure')}
          </Button>
        </View>
      )}
    >
      <Text className="font-sans-semibold text-[15px] leading-[21px] text-muted-foreground">
        {t(
          `Dürfen wir sehen, welche Seiten und Funktionen du nutzt${PURCHASES ? ' und ob du Plus hast' : ''}? Die Daten laufen unter einer Zufallsnummer, liegen nur auf unserem eigenen Server und werden nie verkauft. Was und wie viel du trinkst, dein Name und deine Mail sind nicht dabei.`,
          `May we see which screens and features you use${PURCHASES ? ' and whether you have Plus' : ''}? The data runs under a random number, stays on our own server and is never sold. What and how much you drink, your name and your email are not included.`,
        )}
      </Text>
      <Text className="font-sans-semibold text-[15px] leading-[21px] text-muted-foreground">
        {t('Du kannst das jederzeit in den Einstellungen ändern.', 'You can change this in Settings at any time.')}
      </Text>
      <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(PRIVACY_URL)} className="min-h-12 justify-center self-start">
        <Text className="font-sans-bold text-[15px] text-primary">{t('Datenschutz', 'Privacy')}</Text>
      </Pressable>
    </Sheet>
  )
}
