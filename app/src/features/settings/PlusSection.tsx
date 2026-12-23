import { router } from 'expo-router'
import { Coins, Gift, RefreshCw, Settings } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Linking, Platform, View } from 'react-native'
import { PLUS_COIN_BONUS, PLUS_MONTHLY_COINS, type PlusStatus } from '@shared/index.ts'
import { ListRow, Text } from '@/components/ui'
import { Gradient } from '@/features/plus/gradient'
import { ItemArt } from '@/features/plus/item-art'
import { storeName } from '@/features/plus/legal'
import { useRestore } from '@/features/plus/paywall'
import { PlusBadge } from '@/features/plus/plus-badge'
import { PlusButton } from '@/features/plus/plus-button'
import { openPlus, usePlus, usePlusStore } from '@/features/plus/state'
import { locale } from '@/features/today/format'
import { PURCHASES } from '@/lib/flags'
import { t } from '@/lib/lang'
import * as purchases from '@/lib/purchases'
import { useApp } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { Section } from './parts'

const SUBSCRIPTIONS = Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions?package=io.mxgi.bunnysip'
const dateLabel = (iso: string, year = true) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'long', ...(year && { year: 'numeric' }) })

/** The status the device or the server knows, whichever is active. */
function usePlusStatus(): PlusStatus | null {
  const device = usePlusStore((s) => s.device)
  const server = useApp((s) => s.store?.plus)
  return usePlus() ? (device.active ? device : (server ?? null)) : null
}

/** Settings: Plus status card, manage and restore, and the shop (frame Einstellungen · Plus). Gone while purchases are off, except the status for who has Plus. */
export function PlusSection() {
  const status = usePlusStatus()
  const restoring = useRestore()
  const canBuy = purchases.available()
  const manage = async () => void Linking.openURL((await purchases.manageUrl().catch(() => null)) ?? SUBSCRIPTIONS)
  const nextMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString()

  if (!PURCHASES && !status) return null
  return (
    <>
      <StatusCard status={status} />
      {(status || canBuy) && (
        <Section
          title="Bunny Sip Plus"
          footer={status ? t('Kündigen geht jederzeit im Store. Deine Teile, Münzen und dein Fortschritt bleiben immer bei dir.', 'Cancel any time in the store. Your items, coins and progress always stay with you.') : undefined}
        >
          {status && (
            <ListRow
              icon={Settings}
              iconColor="plus"
              title={t('Abo verwalten', 'Manage subscription')}
              subtitle={t(`Plan wechseln oder kündigen in ${storeName}`, `Change plan or cancel in ${storeName}`)}
              onPress={() => void manage()}
            />
          )}
          {canBuy && <ListRow icon={RefreshCw} iconColor="plus" title={t('Käufe wiederherstellen', 'Restore purchases')} onPress={restoring.restore} trailing={false} />}
        </Section>
      )}
      <Section title={PURCHASES ? 'Shop' : t('Münzen', 'Coins')}>
        {PURCHASES && (
          <ListRow
            icon={Gift}
            iconColor="plus"
            title={t('Münzen und Mystery Boxen', 'Coins and mystery boxes')}
            subtitle={
              status
                ? t(`Plus Bonus: ${PLUS_COIN_BONUS * 100} % mehr Münzen`, `Plus bonus: ${PLUS_COIN_BONUS * 100}% more coins`)
                : t('Für Outfits, Fell, Begleiter und Szenen', 'For outfits, fur, companions and scenes')
            }
            onPress={() => router.push('/shop')}
          />
        )}
        {status && (
          <ListRow
            icon={Coins}
            iconColor="carrot"
            title={t('Plus Münzen', 'Plus coins')}
            subtitle={t(`Nächste ${PLUS_MONTHLY_COINS} am ${dateLabel(nextMonth, false)}`, `Next ${PLUS_MONTHLY_COINS} on ${dateLabel(nextMonth, false)}`)}
            trailing={<Text className="text-muted-foreground">+{PLUS_MONTHLY_COINS}</Text>}
          />
        )}
      </Section>
    </>
  )
}

/** The gradient card on top: the active plan and its next date, or what Plus is for free users. */
function StatusCard({ status }: { status: PlusStatus | null }) {
  const colors = useThemeColors()
  const settings = useApp((s) => s.settings)
  const [price, setPrice] = useState<string | null>(null)
  const plan = status?.plan

  useEffect(() => {
    if (plan && purchases.available()) purchases.plans().then((offers) => setPrice(offers.find((o) => o.plan === plan)?.price ?? null), () => undefined)
  }, [plan])

  const title = !status
    ? 'Bunny Sip Plus'
    : status.trial
      ? t('Plus Testwoche läuft', 'Plus trial is on')
      : status.plan === 'monthly'
        ? t('Plus Monat ist aktiv', 'Plus monthly is active')
        : t('Plus Jahr ist aktiv', 'Plus yearly is active')
  const until = status?.until ? dateLabel(status.until) : null
  const text = !status
    ? t('Legendäre Outfits, Trinkbuddys, Emotes und mehr. Trinken bleibt gratis.', 'Legendary outfits, drink buddies, emotes and more. Drinking stays free.')
    : !until
      ? t('Danke, dass du Bunny Sip unterstützt!', 'Thank you for supporting Bunny Sip!')
      : status.trial
        ? t(`Testwoche bis ${until}, vorher jederzeit kündbar.`, `Trial until ${until}, cancel any time before.`)
        : price
          ? t(`Verlängert sich am ${until} für ${price}`, `Renews on ${until} for ${price}`)
          : t(`Verlängert sich am ${until}`, `Renews on ${until}`)

  return (
    <View className="gap-3.5 overflow-hidden rounded-card p-[18px]">
      <Gradient colors={[colors.plusGround, colors.legendaryGround]} angle={35} />
      <View accessible accessibilityLabel={`${title}. ${text}`} className="flex-row items-center gap-3.5">
        <View className="size-[72px] items-center justify-end overflow-hidden rounded-full bg-card">
          <ItemArt id={status ? 'love' : 'wink'} fur={settings.fur} size={64} />
        </View>
        <View className="flex-1 items-start gap-1">
          <PlusBadge size="sm" />
          <Text className="font-display text-[20px] leading-[25px]">{title}</Text>
          <Text className="font-sans-semibold text-[14px] leading-[19px] text-muted-foreground">{text}</Text>
        </View>
      </View>
      {!status && <PlusButton size="md" label={t('Plus ansehen', 'See Plus')} onPress={() => openPlus('settings')} />}
    </View>
  )
}
