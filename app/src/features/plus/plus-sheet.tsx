import { GlassWater, Map as MapIcon, Trophy, type LucideIcon } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { PLUS_MONTHLY_COINS, rarityOf, shopItem } from '@shared/index.ts'
import { Icon, Sheet, Text } from '@/components/ui'
import { track } from '@/lib/analytics'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import * as purchases from '@/lib/purchases'
import { toast } from '@/lib/toast'
import { useApp } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { BenefitRow, TileArt } from './benefits'
import { buyTracked } from './buy'
import { Gradient, mix } from './gradient'
import { ItemArt } from './item-art'
import { outfitName } from '@/features/burrow/outfits'
import { storeName } from './legal'
import { LegalLinks, PlayNote } from './paywall'
import { PlusButton } from './plus-button'
import { RarityPill } from './rarity'
import { usePlans } from './plan-picker'
import type { PlusPlacement } from './state'
import { awaitPlus } from './store-api'
import { reminderDay, scheduleTrialReminder, TRIAL_REMINDER_DAYS } from './trial-reminder'

const ICONS: Partial<Record<PlusPlacement, LucideIcon>> = { widget: GlassWater, bonus: MapIcon, challenges: Trophy }

function copy(placement: PlusPlacement, item: string | undefined, bunny: string) {
  const price = item ? shopItem(item)?.price : undefined
  if (item && rarityOf(item) === 'legendary')
    return t(
      `Legendäre Teile gibt es mit Bunny Sip Plus. Danach kostet es ${price ?? 600} Münzen, jeden Monat bekommst du ${PLUS_MONTHLY_COINS} dazu.`,
      `Legendary items come with Bunny Sip Plus. Then it costs ${price ?? 600} coins, and you get ${PLUS_MONTHLY_COINS} every month.`,
    )
  switch (placement) {
    case 'buddy':
      return t(`Mit Plus trinkt ${item ? outfitName(item) : 'dein Buddy'} mit dir. Zurück zu ${bunny} geht jederzeit.`, `With Plus, ${item ? outfitName(item) : 'your buddy'} drinks with you. Switch back to ${bunny} any time.`)
    case 'emote':
      return t(`Mit Plus reagiert ${bunny} auf dich: Zwinkern, Küsschen und Winken.`, `With Plus, ${bunny} reacts to you: winks, kisses and waves.`)
    case 'widget':
      return t('Mit Plus trägst du direkt vom Homescreen ein, ohne die App zu öffnen.', 'With Plus you log right from the home screen, without opening the app.')
    case 'bonus':
      return t('Mit Plus geht der Wochenpfad weiter: fünf Stationen mit Münzen und einer Mystery Box.', 'With Plus the weekly trail goes on: five stations with coins and a mystery box.')
    case 'challenges':
      return t('Mit Plus gibt es jeden Monat drei Challenges mit legendären Teilen, Boxen und Münzen.', 'With Plus there are three challenges every month with legendary items, boxes and coins.')
    default:
      return t('Trinken bleibt immer gratis. Plus macht eure Welt größer.', 'Drinking stays free forever. Plus makes your world bigger.')
  }
}

function title(placement: PlusPlacement, item: string | undefined) {
  if (item) return outfitName(item)
  return { widget: t('Schnell eintragen', 'Quick add'), bonus: t('Bonuspfad', 'Bonus path'), challenges: t('Plus Challenges', 'Plus challenges') }[placement as string] ?? 'Bunny Sip Plus'
}

/** The contextual Plus sheet: the tapped item big, why it needs Plus, two benefits, the trial button and all plans. */
export function PlusSheet({ placement, item, onClose, onAllPlans }: { placement: PlusPlacement; item?: string; onClose: () => void; onAllPlans: () => void }) {
  const settings = useApp((s) => s.settings)
  const bunny = settings.bunnyName || 'Hops'
  const yearly = usePlans()?.find((o) => o.plan === 'yearly') ?? null
  const [busy, setBusy] = useState(false)
  const canBuy = purchases.available()
  const icon = ICONS[placement]
  const legendary = !!item && rarityOf(item) === 'legendary'
  const colors = useThemeColors()

  useEffect(() => track('plus_sheet_viewed', { placement, item }), [placement, item])

  /** `close` slides the sheet away, then onOpenChange(false) leaves the route. */
  const buy = async (close: () => void) => {
    if (!yearly) return onAllPlans()
    setBusy(true)
    try {
      if (await buyTracked(yearly, placement)) {
        haptic.success()
        toast(t('Willkommen bei Plus!', 'Welcome to Plus!'), { id: `plus-${placement}` })
        void awaitPlus()
        void scheduleTrialReminder(yearly.trialDays, bunny).catch(() => undefined)
        close()
      }
    } catch {
      toast.error(t('Der Kauf hat nicht geklappt. Versuch es bitte noch einmal.', "The purchase didn't work. Please try again."))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title={title(placement, item)} closeLabel={t('Schließen', 'Close')} closeButton
      footer={(close) => (
        <View className="items-center gap-1.5">
          {canBuy ? (
            <>
              <PlusButton
                label={yearly?.trialDays ? t(`${yearly.trialDays} Tage gratis testen`, `Try ${yearly.trialDays} days free`) : t('Plus holen', 'Get Plus')}
                sublabel={yearly ? (yearly.trialDays ? t(`danach ${yearly.price} pro Jahr`, `then ${yearly.price} a year`) : t(`${yearly.price} pro Jahr`, `${yearly.price} a year`)) : undefined}
                loading={busy}
                onPress={() => void buy(close)}
              />
              <Text className="text-center font-sans-semibold text-[12px] leading-4 text-muted-foreground">
                {yearly && reminderDay(yearly.trialDays) ? t(`Wir erinnern dich ${TRIAL_REMINDER_DAYS} Tage vor Ende. `, `We remind you ${TRIAL_REMINDER_DAYS} days before it ends. `) : ''}
                {t(`Verlängert sich automatisch, bis du in den Einstellungen von ${storeName} kündigst.`, `Renews automatically until you cancel in your ${storeName} settings.`)}
              </Text>
              <LegalLinks restore onRestored={() => close()} />
            </>
          ) : (
            <PlayNote />
          )}
          <Pressable accessibilityRole="button" onPress={onAllPlans} className="min-h-12 justify-center px-3">
            <Text className="font-sans-bold text-[15px] text-plus">{t('Alle Pläne ansehen', 'See all plans')}</Text>
          </Pressable>
        </View>
      )}
    >
      <View className="items-center gap-2">
        <View className="size-[170px] items-center justify-center">
          <Gradient kind="glow" colors={[legendary ? mix(colors.coinLight, colors.legendaryGround, 0.45) : colors.plusGround, colors.card]} />
          {icon ? <View className="flex-1 justify-center"><Icon as={icon} size={56} color="plus" /></View> : <ItemArt id={item ?? (placement === 'emote' ? 'wink' : 'star-crown')} fur={settings.fur} size={150} />}
        </View>
        {legendary && <RarityPill rarity="legendary" className="self-center" />}
        <Text className="text-center font-sans-semibold text-[15px] leading-[21px] text-muted-foreground">{copy(placement, item, bunny)}</Text>
      </View>
      <View className="gap-3">
        <BenefitRow
          title={t('Jeden Monat ein neues Legendär', 'A new legendary every month')}
          text={t('Sternenkrone, Drache, Regenbogen und mehr.', 'Star crown, dragon, rainbow and more.')}
          art={<TileArt id="star-crown" fur={settings.fur} />}
        />
        <BenefitRow title={t('Trinkbuddys und Emotes', 'Drink buddies and emotes')} text={t('Katze, Lama, Shiba und ein Zwinkern.', 'Cat, llama, Shiba and a wink.')} art={<TileArt id="cat" />} />
      </View>
    </Sheet>
  )
}
