import { Check, Lock, Sparkles } from 'lucide-react-native'
import { View } from 'react-native'
import { Coin } from '@/components/bunny/Coin'
import { legendaryGround, legendaryText, PLUS_GRADIENT, plusGround, plusText } from '@/components/plus-ui'
import { Icon, PressableScale, Text } from '@/components/ui'
import { openPlus, type PlusPlacement } from '@/features/plus/state'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { PerkPreview, type GridKind } from './perk-preview'
import { achievementDescription, outfitName, requirementLabel, shortName, type ItemStatus } from './outfits'

type Props = {
  /** Item ids in order; null is "none" (no outfit, no companion, no weather). */
  items: (string | null)[]
  /** Outfits are shown on the bunny in its fur, fur colours on a bunny without outfit, the rest as pictures. */
  kind: GridKind
  /** Kind per item, for a section that mixes kinds (the Christmas collection). */
  kindOf?: (id: string | null) => GridKind
  /** The worn item, or several when the section mixes kinds. */
  selected: string | null | (string | null)[]
  fur?: string | null
  statusOf: (id: string) => ItemStatus
  onSelect: (id: string | null) => void
  onBuy?: (id: string) => void
  /** Tiles per row: 3 (wardrobe) or 4 (buddies, emotes). */
  columns?: 3 | 4
}

/**
 * A wardrobe section. Owned items are put on with a tap; others show what it takes: a milestone, coins, a weekly goal
 * or Plus (tapping a Plus item opens the Plus sheet with it).
 */
export function OutfitGrid({ items, kind, kindOf, selected, fur, statusOf, onSelect, onBuy, columns = 3 }: Props) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={GROUP[kind]()} className="-m-1.5 flex-row flex-wrap">
      {items.map((id) => {
        const status: ItemStatus = id ? statusOf(id) : { kind: 'owned' }
        const press = () => {
          if (status.kind === 'owned') return onSelect(id)
          if ((status.kind === 'shop' || status.kind === 'legendary') && id) return onBuy?.(id)
          if (status.kind === 'plus') return openPlus(PLACEMENT[kind], id ?? undefined)
          toast(lockedHint(id, status))
        }
        return (
          <Tile key={id ?? 'none'} kind={kindOf?.(id) ?? kind} id={id} status={status} selected={Array.isArray(selected) ? selected.includes(id) : selected === id} columns={columns} onPress={press}>
            <PerkPreview kind={kindOf?.(id) ?? kind} id={id} fur={fur} size={columns === 4 ? 56 : 64} />
          </Tile>
        )
      })}
    </View>
  )
}

const GROUP: Record<GridKind, () => string> = {
  outfit: () => t('Outfits', 'Outfits'),
  fur: () => t('Fellfarben', 'Fur colours'),
  companion: () => t('Begleiter', 'Companions'),
  weather: () => t('Wetter', 'Weather'),
  scene: () => t('Umgebungen', 'Scenes'),
  buddy: () => t('Trinkbuddys', 'Drink buddies'),
  emote: () => t('Emotes', 'Emotes'),
}

const PLACEMENT: Record<GridKind, PlusPlacement> = { outfit: 'legendary', fur: 'legendary', companion: 'legendary', weather: 'legendary', scene: 'legendary', buddy: 'buddy', emote: 'emote' }

function lockedHint(id: string | null, status: ItemStatus) {
  const name = outfitName(id)
  if (status.kind === 'milestone') return `${name}: ${achievementDescription(status.achievement)}`
  return t(`${name}: Schaffe ein Wochenziel auf dem Wochenpfad.`, `${name}: Finish a weekly goal on the weekly trail.`)
}

function tileLabel(name: string, id: string | null, status: ItemStatus) {
  switch (status.kind) {
    case 'owned':
      return name
    case 'shop':
      return t(`${name}, ${status.price} Münzen`, `${name}, ${status.price} coins`)
    case 'legendary':
      return t(`${name}, legendär, ${status.price} Münzen`, `${name}, legendary, ${status.price} coins`)
    case 'plus':
      return t(`${name}, nur mit Plus`, `${name}, Plus only`)
    default:
      return `${name}, ${t('gesperrt', 'locked')}. ${lockedHint(id, status)}`
  }
}

type TileProps = { kind: GridKind; id: string | null; status: ItemStatus; selected: boolean; columns: 3 | 4; onPress: () => void; children: React.ReactNode }

function Tile({ kind, id, status, selected, columns, onPress, children }: TileProps) {
  const owned = status.kind === 'owned'
  const locked = status.kind === 'milestone' || status.kind === 'epic'
  const plus = status.kind === 'plus'
  const legendary = status.kind === 'legendary'

  return (
    <View className={columns === 4 ? 'w-1/4 p-[5px]' : 'w-1/3 p-1.5'}>
      <PressableScale
        haptic={owned ? 'select' : 'tap'}
        accessibilityRole="radio"
        aria-checked={selected}
        aria-disabled={locked}
        accessibilityLabel={tileLabel(outfitName(id), id, status)}
        onPress={onPress}
        className={cn(
          'items-center gap-1 rounded-card border-2 px-1 pt-3 pb-2.5',
          selected ? 'border-primary bg-secondary' : 'border-transparent bg-card',
          !selected && 'shadow-soft dark:border-border dark:shadow-none',
          status.kind === 'epic' && 'border-[#B98CFF]/60',
          legendary && cn('border-[#FFB347]', legendaryGround),
          plus && cn('border-[#FF8FB1]/70', plusGround),
        )}
      >
        <View style={{ opacity: locked ? 0.35 : plus ? 0.45 : 1 }}>{children}</View>
        <Text variant="label" numberOfLines={1} className="text-center text-[14px] leading-[18px]">
          {shortName(id)}
        </Text>
        <Footer kind={kind} status={status} selected={selected} />
        {plus ? (
          <View className="absolute top-2 right-2 rounded-full px-1.5 py-0.5" style={{ backgroundImage: PLUS_GRADIENT, backgroundColor: '#C93A74' }}>
            <Text className="font-sans-bold text-[10px] uppercase leading-[13px] tracking-wider text-white">Plus</Text>
          </View>
        ) : (
          (locked || selected || legendary) && (
            <View
              className={cn('absolute top-2 right-2 size-6 items-center justify-center rounded-full', selected ? 'bg-primary' : status.kind === 'epic' ? 'bg-[#9B6BFF]' : legendary ? 'bg-[#FFB347]' : 'bg-muted')}
            >
              <Icon
                as={selected ? Check : locked && status.kind !== 'epic' ? Lock : Sparkles}
                size={13}
                strokeWidth={3}
                color={selected ? 'primaryForeground' : status.kind === 'epic' ? 'card' : legendary ? '#3B2F3A' : 'mutedForeground'}
              />
            </View>
          )
        )}
      </PressableScale>
    </View>
  )
}

function Footer({ kind, status, selected }: { kind: GridKind; status: ItemStatus; selected: boolean }) {
  if (status.kind === 'shop' || status.kind === 'legendary')
    return (
      <>
        {status.kind === 'legendary' && <Text className={cn('font-sans-bold text-center text-[11px] leading-[14px]', legendaryText)}>{status.hint ?? t('Legendär', 'Legendary')}</Text>}
        <View className={cn('flex-row items-center gap-1 rounded-full px-2 py-0.5', status.kind === 'legendary' ? 'bg-card/80 dark:bg-card' : 'bg-[#FFF1C9] dark:bg-[#4A3B1F]')}>
          <Coin size={14} />
          <Text className="font-sans-bold text-[12px] leading-[15px]">{status.price}</Text>
        </View>
      </>
    )
  if (status.kind === 'plus')
    return <Text className={cn('font-sans-bold text-center text-[11px] leading-[14px]', plusText)}>{kind === 'outfit' ? t('Nur mit Plus', 'Plus only') : t('Mit Plus', 'With Plus')}</Text>
  const hint = status.kind === 'milestone' ? requirementLabel(status.achievement) : status.kind === 'epic' ? t('Epic · Wochenziel', 'Epic · weekly goal') : selected ? t('Angezogen', 'Wearing') : ' '
  return (
    <Text variant="caption" numberOfLines={2} className={cn('text-center text-[11px] leading-[14px]', status.kind === 'epic' && 'font-sans-bold text-[#9B6BFF]')}>
      {hint}
    </Text>
  )
}
