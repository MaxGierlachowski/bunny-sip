import { getLocales } from 'expo-localization'
import { router } from 'expo-router'
import { ChevronLeft, UserRound } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PRODUCTS, closedBoxes, packCoins, paidBoxesAllowed, type ProductId } from '@shared/index.ts'
import { Coin } from '@/components/bunny/Coin'
import { Button, Card, Text } from '@/components/ui'
import { locale } from '@/features/today/format'
import { track } from '@/lib/analytics'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import * as purchases from '@/lib/purchases'
import type { ProductOffer } from '@/lib/purchases'
import { toast } from '@/lib/toast'
import { useApp, useWallet } from '@/store'
import { BoxArt, BoxOffer } from './box-offer'
import { buyTracked } from './buy'
import { CoinPack } from './coin-pack'
import { storeName } from './legal'
import { OddsTable } from './odds'
import { LegalLinks, PlayNote, useRestore } from './paywall'
import { readyToBuy } from './service'
import { usePlus } from './state'
import { awaitCredit, refreshStore, useOfficialAccount } from './store-api'

const COINS: ProductId[] = ['coins_250', 'coins_700', 'coins_1600']
const BOXES: ProductId[] = ['box_1', 'box_2', 'box_5']
const ART = ['small', 'medium', 'large'] as const

const money = (value: number, currency: string) => new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value)
/** The pack with the most per euro gets the ribbon. */
const bestOf = (ids: ProductId[], offers: Map<ProductId, ProductOffer>) =>
  ids.reduce<ProductId | null>((best, id) => {
    const per = (x: ProductId) => PRODUCTS[x].amount / (offers.get(x)?.value ?? Infinity)
    return offers.has(id) && (!best || per(id) > per(best)) ? id : best
  }, null)

/** Route /shop: coin packs and mystery boxes for real money, odds right under the boxes, restore at the end. */
export function ShopScreen() {
  const insets = useSafeAreaInsets()
  const plus = usePlus()
  const official = useOfficialAccount()
  const { balance } = useWallet()
  const settings = useApp((s) => s.settings)
  const store = useApp((s) => s.store)
  const [offers, setOffers] = useState(new Map<ProductId, ProductOffer>())
  const [busy, setBusy] = useState<ProductId | null>(null)
  const canBuy = purchases.available()
  const boxesAllowed = paidBoxesAllowed(getLocales()[0]?.regionCode)
  const waiting = closedBoxes(settings, store).length
  const restoring = useRestore()

  useEffect(() => track('shop_viewed'), [])

  useEffect(() => {
    if (canBuy) purchases.products().then((list) => setOffers(new Map(list.map((o) => [o.id, o]))), () => undefined)
    if (official) refreshStore().catch(() => undefined)
  }, [canBuy, official])

  const buy = async (id: ProductId) => {
    const offer = offers.get(id)
    if (!official) return router.push('/account')
    if (!offer) return
    setBusy(id)
    const before = useApp.getState().store
    try {
      // Bought under an anonymous store id, the coins would never reach the account.
      if (!(await readyToBuy())) {
        toast.error(t('Dein Konto ist gerade nicht erreichbar. Versuch es gleich noch einmal.', 'Your account cannot be reached right now. Please try again in a moment.'))
        return
      }
      if (!(await buyTracked(offer, 'shop'))) return
      haptic.success()
      toast(t('Danke! Dein Kauf wird gutgeschrieben …', 'Thank you! Your purchase is on its way …'), { id: 'shop-credit' })
      const after = await awaitCredit(before)
      if (!after) toast(t('Dein Kauf kommt in ein paar Minuten an.', 'Your purchase arrives in a few minutes.'), { id: 'shop-credit' })
      else if (PRODUCTS[id].kind === 'boxes') router.push('/box')
      else toast(t(`+${(after.coins - (before?.coins ?? 0)).toLocaleString(locale)} Münzen`, `+${(after.coins - (before?.coins ?? 0)).toLocaleString(locale)} coins`), { id: 'shop-credit' })
    } catch {
      toast.error(t('Der Kauf hat nicht geklappt. Versuch es bitte noch einmal.', "The purchase didn't work. Please try again."))
    } finally {
      setBusy(null)
    }
  }

  const price = (id: ProductId) => offers.get(id)?.price ?? null
  const per = (id: ProductId) => {
    const offer = offers.get(id)
    if (PRODUCTS[id].amount === 1) return t('Ein Teil', 'One item')
    return offer ? t(`${money(offer.value / PRODUCTS[id].amount, offer.currency)} pro Box`, `${money(offer.value / PRODUCTS[id].amount, offer.currency)} per box`) : ''
  }
  const bestCoins = bestOf(COINS, offers)
  const bestBox = bestOf(BOXES, offers)

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="h-14 flex-row items-center justify-between px-3">
        <Button
          variant="ghost"
          size="icon"
          icon={ChevronLeft}
          className="bg-card"
          accessibilityLabel={t('Zurück', 'Back')}
          haptic="select"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
        <Text accessibilityRole="header" className="font-display text-[22px] leading-7">
          Shop
        </Text>
        <View
          accessible
          accessibilityLabel={t(`${balance} Münzen`, `${balance} coins`)}
          className="flex-row items-center gap-1.5 rounded-full bg-card px-3 py-1.5 shadow-soft dark:border dark:border-border dark:shadow-none"
        >
          <Coin size={20} />
          <Text className="font-sans-bold text-[16px] leading-[22px]">{balance.toLocaleString(locale)}</Text>
        </View>
      </View>
      <ScrollView contentContainerClassName="gap-7 px-5 pt-2" contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {!canBuy ? <PlayNote /> : !official && <SignInCard />}
        {official && waiting > 0 && (
          <Card className="flex-row items-center gap-3.5">
            <BoxArt size={52} />
            <Text className="flex-1 font-sans-extrabold text-[16px] leading-[21px]">
              {waiting === 1 ? t('1 Box wartet auf dich', '1 box is waiting for you') : t(`${waiting} Boxen warten auf dich`, `${waiting} boxes are waiting for you`)}
            </Text>
            <Button size="sm" onPress={() => router.push('/box')}>
              {t('Öffnen', 'Open')}
            </Button>
          </Card>
        )}

        <View className="gap-3">
          <Text variant="title" accessibilityRole="header" className="text-[22px] leading-7">
            {t('Münzen', 'Coins')}
          </Text>
          <Text className="-mt-1 font-sans-semibold text-[15px] leading-5 text-muted-foreground">
            {t('Für Outfits, Fell, Begleiter und Szenen. Münzen verfallen nie.', 'For outfits, fur, companions and scenes. Coins never expire.')}
          </Text>
          <View className="flex-row gap-2.5 pt-2">
            {COINS.map((id, i) => (
              <CoinPack
                key={id}
                art={ART[i]}
                coins={PRODUCTS[id].amount}
                plusCoins={packCoins(PRODUCTS[id].amount, true)}
                price={price(id)}
                best={id === bestCoins}
                disabled={busy !== null || !canBuy}
                onPress={() => void buy(id)}
              />
            ))}
          </View>
        </View>

        {boxesAllowed && (
          <View className="gap-3">
            <Text variant="title" accessibilityRole="header" className="text-[22px] leading-7">
              {t('Mystery Boxen', 'Mystery boxes')}
            </Text>
            <Text className="-mt-1 font-sans-semibold text-[15px] leading-5 text-muted-foreground">
              {t('Jede Box bringt ein Teil, das du noch nicht hast.', 'Every box brings an item you do not have yet.')}
            </Text>
            <View className="gap-2.5">
              {BOXES.map((id) => (
                <BoxOffer
                  key={id}
                  count={PRODUCTS[id].amount}
                  per={per(id)}
                  price={price(id)}
                  best={id === bestBox}
                  disabled={busy !== null || !canBuy}
                  onPress={() => void buy(id)}
                />
              ))}
            </View>
            <OddsTable plus={plus} />
          </View>
        )}

        <View className="items-center gap-1">
          {canBuy && (
            <Button variant="ghost" size="sm" loading={restoring.busy} onPress={restoring.restore}>
              <Text className="font-sans-bold text-[15px] text-muted-foreground">{t('Käufe wiederherstellen', 'Restore purchases')}</Text>
            </Button>
          )}
          <Text className="text-center font-sans-semibold text-[12px] leading-4 text-muted-foreground">
            {t(`Preise inklusive MwSt. Bezahlt wird über ${storeName}.`, `Prices include VAT. Paid through ${storeName}.`)}
          </Text>
          <LegalLinks restore={false} />
        </View>
      </ScrollView>
    </View>
  )
}

/** Coins and boxes are kept by the server, so buying them needs an account there. */
function SignInCard() {
  return (
    <Card className="gap-3">
      <Text variant="headline">{t('Melde dich an, um einzukaufen', 'Sign in to shop')}</Text>
      <Text className="font-sans-semibold text-[15px] leading-[21px] text-muted-foreground">
        {t(
          'Münzen und Mystery Boxen liegen sicher in deinem Bunny Sip Konto, so gehen sie nie verloren. Plus geht auch ohne Konto.',
          'Coins and mystery boxes are kept safe in your Bunny Sip account, so they are never lost. Plus works without an account.',
        )}
      </Text>
      <Button icon={UserRound} onPress={() => router.push('/account')}>
        {t('Anmelden', 'Sign in')}
      </Button>
    </Card>
  )
}
