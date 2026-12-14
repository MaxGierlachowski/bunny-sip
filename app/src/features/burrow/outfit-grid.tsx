import { Check, Lock, Sparkles } from 'lucide-react-native'
import { View } from 'react-native'
import { Coin } from '@/components/bunny/Coin'
import { Icon, PressableScale, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import type { PerkKind } from '@shared/index.ts'
import { PerkPreview } from './perk-preview'
import { achievementDescription, outfitName, requirementLabel, type ItemStatus } from './outfits'

type Props = {
  /** Item ids in order; null is "none" (no outfit, no companion, no weather). */
  items: (string | null)[]
  /** Outfits are shown on the bunny in its fur, fur colours on a bunny without outfit, the rest as pictures. */
  kind: PerkKind
  /** Kind per item, for a section that mixes kinds (the Christmas collection). */
  kindOf?: (id: string | null) => PerkKind
  /** The worn item, or several when the section mixes kinds. */
  selected: string | null | (string | null)[]
  fur?: string | null
  statusOf: (id: string) => ItemStatus
  onSelect: (id: string | null) => void
  onBuy: (id: string) => void
}

/** A wardrobe section. Owned items are put on with a tap; others show what it takes: a milestone, coins or a weekly goal. */
export function OutfitGrid({ items, kind, kindOf, selected, fur, statusOf, onSelect, onBuy }: Props) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={GROUP[kind]()} className="-m-1.5 flex-row flex-wrap">
      {items.map((id) => {
        const status: ItemStatus = id ? statusOf(id) : { kind: 'owned' }
        const press = () => {
          if (status.kind === 'owned') return onSelect(id)
          if (status.kind === 'shop' && id) return onBuy(id)
          toast(lockedHint(id, status))
        }
        return (
          <Tile key={id ?? 'none'} id={id} status={status} selected={Array.isArray(selected) ? selected.includes(id) : selected === id} onPress={press}>
            <PerkPreview kind={kindOf?.(id) ?? kind} id={id} fur={fur} size={64} />
          </Tile>
        )
      })}
    </View>
  )
}

const GROUP: Record<PerkKind, () => string> = {
  outfit: () => t('Outfits', 'Outfits'),
  fur: () => t('Fellfarben', 'Fur colours'),
  companion: () => t('Begleiter', 'Companions'),
  weather: () => t('Wetter', 'Weather'),
  scene: () => t('Umgebungen', 'Scenes'),
}

function lockedHint(id: string | null, status: ItemStatus) {
  const name = outfitName(id)
  if (status.kind === 'milestone') return `${name}: ${achievementDescription(status.achievement)}`
  return t(`${name}: Schaffe ein Wochenziel auf dem Wochenpfad.`, `${name}: Finish a weekly goal on the weekly trail.`)
}

function Tile({ id, status, selected, onPress, children }: { id: string | null; status: ItemStatus; selected: boolean; onPress: () => void; children: React.ReactNode }) {
  const name = outfitName(id)
  const owned = status.kind === 'owned'
  const locked = status.kind === 'milestone' || status.kind === 'epic'
  const label = owned
    ? name
    : status.kind === 'shop'
      ? t(`${name}, ${status.price} Münzen`, `${name}, ${status.price} coins`)
      : `${name}, ${t('gesperrt', 'locked')}. ${lockedHint(id, status)}`

  return (
    <View className="w-1/3 p-1.5">
      <PressableScale
        haptic={owned ? 'select' : 'tap'}
        accessibilityRole="radio"
        aria-checked={selected}
        aria-disabled={locked}
        accessibilityLabel={label}
        onPress={onPress}
        className={cn(
          'items-center gap-1 rounded-card border-2 px-1 pt-3 pb-2.5',
          selected ? 'border-primary bg-secondary' : 'border-transparent bg-card',
          !selected && 'shadow-soft dark:border-border dark:shadow-none',
          status.kind === 'epic' && 'border-[#B98CFF]/60',
        )}
      >
        <View style={{ opacity: locked ? 0.35 : 1 }}>{children}</View>
        <Text variant="label" numberOfLines={1} className="text-center text-[14px] leading-[18px]">
          {name}
        </Text>
        <Footer status={status} selected={selected} />
        {(locked || selected) && (
          <View className={cn('absolute top-2 right-2 size-6 items-center justify-center rounded-full', selected ? 'bg-primary' : status.kind === 'epic' ? 'bg-[#9B6BFF]' : 'bg-muted')}>
            <Icon as={selected ? Check : status.kind === 'epic' ? Sparkles : Lock} size={13} strokeWidth={3} color={selected ? 'primaryForeground' : status.kind === 'epic' ? 'card' : 'mutedForeground'} />
          </View>
        )}
      </PressableScale>
    </View>
  )
}

function Footer({ status, selected }: { status: ItemStatus; selected: boolean }) {
  if (status.kind === 'shop')
    return (
      <View className="flex-row items-center gap-1 rounded-full bg-[#FFF1C9] px-2 py-0.5 dark:bg-[#4A3B1F]">
        <Coin size={14} />
        <Text className="font-sans-bold text-[12px] leading-[15px]">{status.price}</Text>
      </View>
    )
  const hint = status.kind === 'milestone' ? requirementLabel(status.achievement) : status.kind === 'epic' ? t('Epic · Wochenziel', 'Epic · weekly goal') : selected ? t('Angezogen', 'Wearing') : ' '
  return (
    <Text variant="caption" numberOfLines={2} className={cn('text-center text-[11px] leading-[14px]', status.kind === 'epic' && 'font-sans-bold text-[#9B6BFF]')}>
      {hint}
    </Text>
  )
}
