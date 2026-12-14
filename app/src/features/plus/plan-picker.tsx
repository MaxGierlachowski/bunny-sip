import { Check } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Icon, Text } from '@/components/ui'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import * as purchases from '@/lib/purchases'
import type { PlanOffer } from '@/lib/purchases'
import { cn } from '@/lib/utils'

/** The store's Plus plans: null while loading, [] where purchases are unavailable or the store failed. */
export function usePlans() {
  const canBuy = purchases.available()
  const [offers, setOffers] = useState<PlanOffer[] | null>(canBuy ? null : [])
  useEffect(() => {
    if (canBuy) purchases.plans().then(setOffers, () => setOffers([]))
  }, [canBuy])
  return offers
}

const title = (plan: PlanOffer['plan']) => (plan === 'yearly' ? t('Jährlich', 'Yearly') : t('Monatlich', 'Monthly'))
const billed = (o: PlanOffer) => (o.plan === 'yearly' ? t(`${o.price} / Jahr`, `${o.price} / year`) : t(`${o.price} / Monat`, `${o.price} / month`))

function detail(o: PlanOffer) {
  if (o.plan === 'monthly') return o.trialDays ? t(`${o.trialDays} Tage gratis`, `${o.trialDays} days free`) : t('ohne Testphase', 'no trial')
  const month = o.perMonth ? t(`entspricht ${o.perMonth} / Monat`, `equals ${o.perMonth} / month`) : ''
  return [o.trialDays ? t(`${o.trialDays} Tage gratis`, `${o.trialDays} days free`) : '', month].filter(Boolean).join(', ')
}

/** One plan: radio, plan name, the billed price as the biggest price (store rule), a small second line, a badge. */
export function PlanOption({ offer, selected, badge, onPress }: { offer: PlanOffer; selected: boolean; badge?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityLabel={`${title(offer.plan)}, ${billed(offer)}, ${detail(offer)}`}
      onPress={() => {
        haptic.select()
        onPress()
      }}
      className={cn('min-h-[72px] flex-row items-center gap-3 rounded-[20px] border-2 px-4 py-3.5', selected ? 'border-plus bg-plus-ground' : 'border-border bg-card')}
    >
      {badge && (
        <View className="absolute -top-[11px] right-3.5 h-[22px] justify-center rounded-full bg-plus px-[9px]">
          <Text className="font-sans-extrabold text-[11px] tracking-[0.03em] text-white">{badge}</Text>
        </View>
      )}
      <View className={cn('size-6 items-center justify-center rounded-full', selected ? 'bg-plus' : 'border-2 border-input')}>
        {selected && <Icon as={Check} size={14} color="#FFFFFF" strokeWidth={3} />}
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="font-sans-extrabold text-[17px] leading-[22px]">{title(offer.plan)}</Text>
        <Text className="font-sans-semibold text-[13px] leading-[18px] text-muted-foreground">{detail(offer)}</Text>
      </View>
      <Text testID={`price-${offer.plan}`} className="text-right font-display text-[18px] leading-[22px]">
        {billed(offer)}
      </Text>
    </Pressable>
  )
}
