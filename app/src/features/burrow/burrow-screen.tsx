import { Pencil } from 'lucide-react-native'
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { OUTFIT_IDS, evaluateAchievements, unlockedOutfits, type OutfitId } from '@shared/index.ts'
import { Bunny } from '@/components/bunny/Bunny'
import { Button, Icon, Input, Sheet, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { useApp } from '@/store'
import { useNow } from '@/features/today/use-now'
import { AchievementList } from './achievement-list'
import { OutfitGrid } from './outfit-grid'
import { outfitName } from './outfits'

/** Burrow tab: the bunny in its outfit, the wardrobe and the milestones that fill it. */
export function BurrowScreen() {
  const insets = useSafeAreaInsets()
  const now = useNow()
  const entries = useApp((s) => s.entries)
  const settings = useApp((s) => s.settings)
  const updateSettings = useApp((s) => s.updateSettings)
  const [hop, setHop] = useState(0)
  const [renaming, setRenaming] = useState(false)

  const progress = evaluateAchievements(entries, settings, now)
  const unlocked = unlockedOutfits(progress)
  const name = settings.bunnyName || 'Hops'
  const select = (outfit: OutfitId | null) => {
    updateSettings({ outfit })
    setHop((h) => h + 1)
  }

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerClassName="gap-6 px-5" contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 32 }}>
      <Text variant="display">{t('Hasenbau', 'Burrow')}</Text>

      <View className="items-center gap-3">
        <View className="items-center justify-end">
          <View className="absolute bottom-2 size-56 rounded-full bg-secondary" />
          <Bunny mood="happy" outfit={settings.outfit} size={190} hopKey={hop} accessibilityLabel={t(`${name} trägt: ${outfitName(settings.outfit)}`, `${name} is wearing: ${outfitName(settings.outfit)}`)} />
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
          {t(`${unlocked.length} von ${OUTFIT_IDS.length} Outfits freigeschaltet`, `${unlocked.length} of ${OUTFIT_IDS.length} outfits unlocked`)}
        </Text>
      </View>

      <View className="gap-3">
        <Text variant="headline" accessibilityRole="header" className="text-[20px] leading-[26px]">
          {t('Kleiderschrank', 'Wardrobe')}
        </Text>
        <OutfitGrid selected={settings.outfit} unlocked={unlocked} onSelect={select} />
      </View>

      <View className="gap-3">
        <Text variant="headline" accessibilityRole="header" className="text-[20px] leading-[26px]">
          {t('Erfolge', 'Milestones')}
        </Text>
        <AchievementList progress={progress} />
      </View>

      <RenameSheet key={String(renaming)} open={renaming} name={name} onClose={() => setRenaming(false)} onSave={(bunnyName) => updateSettings({ bunnyName })} />
    </ScrollView>
  )
}

function RenameSheet({ open, name, onClose, onSave }: { open: boolean; name: string; onClose: () => void; onSave: (name: string) => void }) {
  const [value, setValue] = useState(name)
  const trimmed = value.trim()
  const save = () => {
    if (!trimmed) return
    onSave(trimmed)
    onClose()
  }
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t('Wie heißt dein Hase?', 'What is your bunny called?')}
      closeLabel={t('Schließen', 'Close')}
      footer={
        <Button onPress={save} disabled={!trimmed}>
          {t('Speichern', 'Save')}
        </Button>
      }
    >
      <Input
        label={t('Name', 'Name')}
        value={value}
        onChangeText={setValue}
        maxLength={20}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={save}
        placeholder="Hops"
      />
    </Sheet>
  )
}
