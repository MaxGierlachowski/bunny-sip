import { Pencil } from 'lucide-react-native'
import { useIsFocused } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { COMPANION_IDS, FUR_IDS, SCENE_IDS, WEATHER_IDS, dayKey, evaluateAchievements, rewards, shopItem, unlockedOutfits, type PerkKind, type Settings } from '@shared/index.ts'
import { Bunny } from '@/components/bunny/Bunny'
import { Coin } from '@/components/bunny/Coin'
import { Button, Icon, Input, ScreenScroll, Sheet, Text } from '@/components/ui'
import { ChristmasCollection, FairyLights, ScreenSnow, Snowfall, useChristmas, ownedChristmasOnly } from '@/features/christmas'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { useApp } from '@/store'
import { useNow } from '@/features/today/use-now'
import { AchievementList } from './achievement-list'
import { OutfitGrid } from './outfit-grid'
import { PerkPreview } from './perk-preview'
import { ALL_OUTFITS, itemStatus, outfitName } from './outfits'

/** Burrow tab: the bunny in its outfit, the wardrobe and fur colours (milestones, coins, epics) and the milestones. */
export function BurrowScreen() {
  const now = useNow()
  const entries = useApp((s) => s.entries)
  const settings = useApp((s) => s.settings)
  const gifts = useApp((s) => s.gifts)
  const updateSettings = useApp((s) => s.updateSettings)
  const [hop, setHop] = useState(0)
  const [renaming, setRenaming] = useState(false)
  const [buying, setBuying] = useState<string | null>(null)
  const focused = useIsFocused()
  const christmas = useChristmas(now)

  const progress = evaluateAchievements(entries, settings, now)
  const wallet = rewards(entries, settings, gifts)
  const statusOf = (id: string) => itemStatus(id, settings, wallet, unlockedOutfits(progress))
  const owned = ALL_OUTFITS.filter((id) => statusOf(id).kind === 'owned').length
  const name = settings.bunnyName || 'Hops'
  const wear = (patch: Partial<Settings>) => {
    updateSettings(patch)
    setHop((h) => h + 1)
  }

  return (
    <ScreenScroll
      contentContainerClassName="gap-6 px-5"
      title={t('Hasenbau', 'Burrow')}
      above={christmas.look && <FairyLights paused={!focused} />}
      action={
        <View
          accessible
          accessibilityLabel={t(`${wallet.balance} Münzen`, `${wallet.balance} coins`)}
          className="flex-row items-center gap-1.5 rounded-full bg-card px-3 py-1.5 shadow-soft dark:border dark:border-border dark:shadow-none"
        >
          <Coin size={22} />
          <Text className="font-sans-bold text-[17px] leading-[22px]">{wallet.balance.toLocaleString()}</Text>
        </View>
      }
    >

      <View className="items-center gap-3">
        <View className="items-center justify-end">
          <View className="absolute bottom-2 size-56 overflow-hidden rounded-full bg-secondary">{christmas.look && <Snowfall paused={!focused} />}</View>
          <Bunny
            mood="happy"
            outfit={settings.outfit}
            fur={settings.fur}
            paused={!focused}
            size={190}
            hopKey={hop}
            accessibilityLabel={t(`${name} trägt: ${outfitName(settings.outfit)}`, `${name} is wearing: ${outfitName(settings.outfit)}`)}
          />
        </View>
        <Button variant="ghost" size="sm" onPress={() => setRenaming(true)} accessibilityLabel={t(`${name} umbenennen`, `Rename ${name}`)} haptic="select">
          <View className="flex-row items-center gap-2">
            <Text variant="title">{name}</Text>
            <View className="size-8 items-center justify-center rounded-full bg-secondary">
              <Icon as={Pencil} size={15} strokeWidth={2.5} />
            </View>
          </View>
        </Button>
        <Text variant="caption" className="-mt-2 text-center text-[15px]">
          {t(`${owned} von ${ALL_OUTFITS.length} Outfits im Schrank`, `${owned} of ${ALL_OUTFITS.length} outfits in the wardrobe`)}
        </Text>
      </View>

      {christmas.season && <ChristmasCollection outfit={settings.outfit} scene={settings.scene} fur={settings.fur} statusOf={statusOf} onWear={wear} onBuy={setBuying} />}

      <View className="gap-3">
        <Text variant="headline" accessibilityRole="header" className="text-[20px] leading-[26px]">
          {t('Kleiderschrank', 'Wardrobe')}
        </Text>
        <Text variant="caption" className="-mt-1 text-[15px] leading-[20px]">
          {t('Münzen sammelst du auf dem Wochenpfad, Epics gibt es für jedes Wochenziel.', 'Collect coins on the weekly trail, epics come with every weekly goal.')}
        </Text>
        <OutfitGrid
          items={[null, ...ownedChristmasOnly(ALL_OUTFITS, statusOf)]}
          kind="outfit"
          selected={settings.outfit}
          fur={settings.fur}
          statusOf={statusOf}
          onSelect={(outfit) => wear({ outfit })}
          onBuy={setBuying}
        />
      </View>

      {PERKS.map(({ kind, title, caption, items }) => (
        <View key={kind} className="gap-3">
          <Text variant="headline" accessibilityRole="header" className="text-[20px] leading-[26px]">
            {title()}
          </Text>
          {caption && (
            <Text variant="caption" className="-mt-1 text-[15px] leading-[20px]">
              {caption()}
            </Text>
          )}
          <OutfitGrid
            items={ownedChristmasOnly(items, statusOf)}
            kind={kind}
            selected={settings[kind] ?? (kind === 'fur' ? 'snow' : kind === 'scene' ? 'meadow' : null)}
            fur={settings.fur}
            statusOf={statusOf}
            onSelect={(id) => wear({ [kind]: id })}
            onBuy={setBuying}
          />
        </View>
      ))}

      <View className="gap-3">
        <Text variant="headline" accessibilityRole="header" className="text-[20px] leading-[26px]">
          {t('Erfolge', 'Milestones')}
        </Text>
        <AchievementList progress={progress} />
      </View>

      {renaming && <RenameSheet name={name} onClose={() => setRenaming(false)} onSave={(bunnyName) => updateSettings({ bunnyName })} />}
      {christmas.look && <ScreenSnow paused={!focused} />}
      {buying && <BuySheet id={buying} balance={wallet.balance} outfit={settings.outfit} fur={settings.fur} onClose={() => setBuying(null)} onBought={() => setHop((h) => h + 1)} />}
    </ScreenScroll>
  )
}

type Perk = { kind: Exclude<PerkKind, 'outfit'>; title: () => string; caption?: () => string; items: (string | null)[] }

const PERKS: Perk[] = [
  { kind: 'fur', title: () => t('Fellfarbe', 'Fur colour'), items: [...FUR_IDS] },
  { kind: 'companion', title: () => t('Begleiter', 'Companions'), caption: () => t('Ein kleiner Freund, der bei deinem Hasen bleibt.', 'A little friend who stays with your bunny.'), items: [null, ...COMPANION_IDS] },
  { kind: 'weather', title: () => t('Wetter', 'Weather'), caption: () => t('Animiertes Wetter auf deinem Startbildschirm.', 'Animated weather on your Today screen.'), items: [null, ...WEATHER_IDS] },
  { kind: 'scene', title: () => t('Umgebung', 'Scene'), caption: () => t('Die Landschaft hinter deinem Hasen.', 'The landscape behind your bunny.'), items: [...SCENE_IDS] },
]

const KIND_LABEL: Record<PerkKind, () => string> = {
  outfit: () => t('Neues Outfit', 'New outfit'),
  fur: () => t('Neue Fellfarbe', 'New fur colour'),
  companion: () => t('Neuer Begleiter', 'New companion'),
  weather: () => t('Neues Wetter', 'New weather'),
  scene: () => t('Neue Umgebung', 'New scene'),
}

/** Preview and price of a shop item; buying puts it on right away. */
function BuySheet({ id, balance, outfit, fur, onClose, onBought }: { id: string; balance: number; outfit: string | null; fur?: string | null; onClose: () => void; onBought: () => void }) {
  const item = shopItem(id)
  if (!item) return null
  const name = outfitName(id)
  const missing = item.price - balance
  const buy = () => {
    if (!useApp.getState().buy(id, { dayKey: dayKey(new Date(), useApp.getState().settings.dayStart) })) return
    haptic.success()
    toast(t(`${name} gehört jetzt dir!`, `${name} is yours now!`))
    onBought()
  }

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={name}
      description={KIND_LABEL[item.kind]()}
      closeLabel={t('Schließen', 'Close')}
      footer={(close) => (
        <Button disabled={missing > 0} onPress={() => close(buy)}>
          {missing > 0 ? t(`Noch ${missing} Münzen nötig`, `${missing} more coins needed`) : t(`Für ${item.price} Münzen kaufen`, `Buy for ${item.price} coins`)}
        </Button>
      )}
    >
      <View className="items-center gap-3">
        <View className="size-40 items-center justify-center rounded-full bg-secondary">
          <PerkPreview kind={item.kind} id={id} outfit={outfit} fur={fur} size={item.kind === 'scene' ? 104 : 120} />
        </View>
        <View className="flex-row items-center gap-1.5">
          <Coin size={20} />
          <Text className="font-sans-bold">{item.price}</Text>
          <Text variant="caption" className="text-[15px]">
            {t(`· du hast ${balance}`, `· you have ${balance}`)}
          </Text>
        </View>
        {missing > 0 && (
          <Text variant="caption" className="text-center text-[15px] leading-[20px]">
            {t('Jedes halbe Tagesziel auf dem Wochenpfad bringt Münzen.', 'Every half daily goal on the weekly trail earns coins.')}
          </Text>
        )}
      </View>
    </Sheet>
  )
}

function RenameSheet({ name, onClose, onSave }: { name: string; onClose: () => void; onSave: (name: string) => void }) {
  const [value, setValue] = useState(name)
  const trimmed = value.trim()
  return (
    <Sheet
      open
      onOpenChange={(o) => !o && onClose()}
      title={t('Wie heißt dein Hase?', 'What is your bunny called?')}
      closeLabel={t('Schließen', 'Close')}
      footer={(close) => (
        <Button onPress={() => close(() => onSave(trimmed))} disabled={!trimmed}>
          {t('Speichern', 'Save')}
        </Button>
      )}
    >
      {(close) => (
        <Input
          label={t('Name', 'Name')}
          value={value}
          onChangeText={setValue}
          maxLength={20}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={() => trimmed && close(() => onSave(trimmed))}
          placeholder="Hops"
        />
      )}
    </Sheet>
  )
}
