import { Check, Lock } from 'lucide-react-native'
import { View } from 'react-native'
import { OUTFIT_IDS, type OutfitId } from '@shared/index.ts'
import { Icon, PressableScale, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { BunnyThumb } from './bunny-thumb'
import { achievementDescription, achievementForOutfit, outfitName, requirementLabel } from './outfits'

type Props = { selected: string | null; unlocked: OutfitId[]; onSelect: (outfit: OutfitId | null) => void }

/** "None" plus every outfit. Locked ones show a lock and the milestone that unlocks them. */
export function OutfitGrid({ selected, unlocked, onSelect }: Props) {
  const options: (OutfitId | null)[] = [null, ...OUTFIT_IDS]
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('Outfits', 'Outfits')} className="-m-1.5 flex-row flex-wrap">
      {options.map((id) => (
        <OutfitTile key={id ?? 'none'} id={id} selected={selected === id} locked={!!id && !unlocked.includes(id)} onSelect={onSelect} />
      ))}
    </View>
  )
}

function OutfitTile({ id, selected, locked, onSelect }: { id: OutfitId | null; selected: boolean; locked: boolean; onSelect: Props['onSelect'] }) {
  const achievement = id ? achievementForOutfit(id) : undefined
  const name = outfitName(id)
  const hint = locked && achievement ? requirementLabel(achievement) : selected ? t('Angezogen', 'Wearing') : ' '
  const onPress = () => {
    if (!locked) return onSelect(id)
    if (achievement) toast(t(`${name}: ${achievementDescription(achievement)}`, `${name}: ${achievementDescription(achievement)}`))
  }

  return (
    <View className="w-1/3 p-1.5">
      <PressableScale
        haptic={locked ? 'tap' : 'select'}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected, disabled: locked }}
        accessibilityLabel={locked && achievement ? t(`${name}, gesperrt. ${achievementDescription(achievement)}`, `${name}, locked. ${achievementDescription(achievement)}`) : name}
        onPress={onPress}
        className={cn('items-center gap-1 rounded-card border-2 px-1 pt-3 pb-2.5', selected ? 'border-primary bg-secondary' : 'border-transparent bg-card', !selected && 'shadow-soft dark:border-border dark:shadow-none')}
      >
        <View style={{ opacity: locked ? 0.35 : 1 }}>
          <BunnyThumb outfit={id} size={64} />
        </View>
        <Text variant="label" className="text-center text-[14px] leading-[18px]">
          {name}
        </Text>
        <Text variant="caption" numberOfLines={2} className="text-center text-[11px] leading-[14px]">
          {hint}
        </Text>
        {(locked || selected) && (
          <View className={cn('absolute top-2 right-2 size-6 items-center justify-center rounded-full', locked ? 'bg-muted' : 'bg-primary')}>
            <Icon as={locked ? Lock : Check} size={13} strokeWidth={3} color={locked ? 'mutedForeground' : 'primaryForeground'} />
          </View>
        )}
      </PressableScale>
    </View>
  )
}
