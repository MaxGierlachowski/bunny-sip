import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { DRINK_LIST, drinkLabel, formatVolume, fromDisplay, toDisplay, uuidv7, volumeStep, type Cup, type DrinkId } from '@shared/index.ts'
import { drinkIcon } from '@/features/today/drink-icons'
import { Button, Input, ListRow, Sheet, Stepper, Text, ToggleGroup } from '@/components/ui'
import { lang, t } from '@/lib/lang'
import { undoToast } from '@/lib/toast'
import { useApp } from '@/store'
import { Section } from './parts'

export const MAX_CUPS = 4

/** Favourite cups (quick add buttons on Today): edit, add up to 4, remove with undo, reorder. */
export function CupsSection() {
  const cups = useApp((s) => s.settings.cups)
  const units = useApp((s) => s.settings.units)
  const updateSettings = useApp((s) => s.updateSettings)
  const [editing, setEditing] = useState<Cup | null>(null)

  const setCups = (next: Cup[]) => updateSettings({ cups: next })
  const move = (i: number, dir: -1 | 1) => {
    const next = [...cups]
    ;[next[i], next[i + dir]] = [next[i + dir], next[i]]
    setCups(next)
  }
  const save = (cup: Cup) => {
    setCups(cups.some((c) => c.id === cup.id) ? cups.map((c) => (c.id === cup.id ? cup : c)) : [...cups, cup])
    setEditing(null)
  }
  const remove = (cup: Cup) => {
    const before = cups
    setCups(cups.filter((c) => c.id !== cup.id))
    setEditing(null)
    undoToast(t(`${cup.name} entfernt`, `${cup.name} removed`), () => setCups(before), { undoLabel: t('Rückgängig', 'Undo') })
  }

  return (
    <>
      <Section
        title={t('Becher', 'Cups')}
        footer={t(`Deine Lieblingsbecher für das Schnell-Eintragen. Bis zu ${MAX_CUPS}.`, `Your favourite cups for quick logging. Up to ${MAX_CUPS}.`)}
      >
        {cups.map((cup, i) => (
          <ListRow
            key={cup.id}
            icon={drinkIcon(cup.drink)}
            iconColor="waterDeep"
            title={cup.name}
            subtitle={`${formatVolume(cup.amountMl, units, lang)} · ${drinkLabel(cup.drink, lang)}`}
            accessibilityLabel={t(`${cup.name} bearbeiten`, `Edit ${cup.name}`)}
            onPress={() => setEditing(cup)}
            trailing={
              <View className="flex-row">
                <Button
                  variant="ghost"
                  size="icon"
                  icon={ChevronUp}
                  disabled={i === 0}
                  accessibilityLabel={t(`${cup.name} nach oben`, `Move ${cup.name} up`)}
                  onPress={() => move(i, -1)}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  icon={ChevronDown}
                  disabled={i === cups.length - 1}
                  accessibilityLabel={t(`${cup.name} nach unten`, `Move ${cup.name} down`)}
                  onPress={() => move(i, 1)}
                />
              </View>
            }
          />
        ))}
        {cups.length < MAX_CUPS && (
          <ListRow
            icon={Plus}
            iconColor="primary"
            title={t('Becher hinzufügen', 'Add a cup')}
            onPress={() => setEditing({ id: uuidv7(), name: '', drink: 'water', amountMl: 250 })}
          />
        )}
      </Section>
      {editing && (
        <CupSheet
          key={editing.id}
          cup={editing}
          isNew={!cups.some((c) => c.id === editing.id)}
          canRemove={cups.length > 1}
          units={units}
          onSave={save}
          onRemove={remove}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

type SheetProps = {
  cup: Cup
  isNew: boolean
  canRemove: boolean
  units: 'ml' | 'oz'
  onSave: (cup: Cup) => void
  onRemove: (cup: Cup) => void
  onClose: () => void
}

function CupSheet({ cup, isNew, canRemove, units, onSave, onRemove, onClose }: SheetProps) {
  const [name, setName] = useState(cup.name)
  const [drink, setDrink] = useState<DrinkId>(cup.drink)
  const [amountMl, setAmountMl] = useState(cup.amountMl)
  const finalName = name.trim() || drinkLabel(drink, lang)

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={isNew ? t('Neuer Becher', 'New cup') : t('Becher bearbeiten', 'Edit cup')}
      closeLabel={t('Schließen', 'Close')}
      footer={(close) => (
        <View className="gap-2">
          <Button onPress={() => close(() => onSave({ ...cup, name: finalName.slice(0, 40), drink, amountMl }))}>{t('Speichern', 'Save')}</Button>
          {!isNew && canRemove && (
            <Button variant="destructive" icon={Trash2} onPress={() => close(() => onRemove(cup))}>
              {t('Becher entfernen', 'Remove cup')}
            </Button>
          )}
        </View>
      )}
    >
      <Input label={t('Name', 'Name')} value={name} onChangeText={setName} placeholder={drinkLabel(drink, lang)} maxLength={40} returnKeyType="done" />
      <Text variant="label">{t('Menge', 'Amount')}</Text>
      <Stepper
        value={toDisplay(amountMl, units)}
        step={volumeStep(units)}
        min={toDisplay(50, units)}
        max={toDisplay(2000, units)}
        onChange={(v) => setAmountMl(fromDisplay(v, units))}
        format={(v) => `${v} ${units}`}
        accessibilityLabel={t('Menge', 'Amount')}
        decrementLabel={t('Weniger', 'Less')}
        incrementLabel={t('Mehr', 'More')}
      />
      <Text variant="label">{t('Getränk', 'Drink')}</Text>
      <ToggleGroup
        accessibilityLabel={t('Getränk', 'Drink')}
        value={drink}
        onValueChange={setDrink}
        options={DRINK_LIST.map((d) => ({ value: d.id, label: d.label[lang], icon: drinkIcon(d.id) }))}
      />
    </Sheet>
  )
}
