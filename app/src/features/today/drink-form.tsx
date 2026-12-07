import { router } from 'expo-router'
import { Check, Info, Trash2, X } from 'lucide-react-native'
import { useState, type ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  DRINK_LIST,
  activeEntries,
  dayKey,
  dayRange,
  dayTime,
  drinkInfo,
  effectiveMl,
  stepVolume,
  type DrinkEntry,
  type DrinkId,
  type Units,
} from '@shared/index.ts'
import { Button, Icon, PressableScale, SheetHeader, Stepper, Text, ToggleGroup } from '@/components/ui'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'
import { useApp } from '@/store'
import { drinkIcon, drinkTint } from './drink-icons'
import { amountLabel, drinkName, entryTitle, factorLabel, keyDate, longDate, timeLabel } from './format'
import { deleteWithUndo, logWithUndo } from './log'

const MAX_ML = 2000
const MINUTE = 60_000
const PRESETS = [
  { ml: 50, name: () => t('Schluck', 'Sip') },
  { ml: 250, name: () => t('Glas', 'Glass') },
  { ml: 300, name: () => t('Tasse', 'Mug') },
  { ml: 500, name: () => t('Flasche', 'Bottle') },
]
const AGO = [0, 15, 30, 60, 120]
const DAYPARTS = [
  { time: '08:00', name: () => t('Morgens', 'Morning') },
  { time: '12:00', name: () => t('Mittags', 'Noon') },
  { time: '16:00', name: () => t('Nachmittags', 'Afternoon') },
  { time: '20:00', name: () => t('Abends', 'Evening') },
]

type Props = {
  /** Edit this entry; without it a new drink is added. */
  entry?: DrinkEntry
  /** Day key to backfill (default today). */
  day?: string
}

/** Drink sheet: drink type, amount and time, then one big save. Also edits an entry (with delete). */
export function DrinkForm({ entry, day }: Props) {
  const insets = useSafeAreaInsets()
  const settings = useApp((s) => s.settings)
  const units = settings.units
  const today = dayKey(new Date(), settings.dayStart)
  const targetDay = entry ? dayKey(new Date(entry.loggedAt), settings.dayStart) : (day ?? today)
  const backfill = !entry && targetDay !== today
  const [initial] = useState(() => entry ?? lastDrink())

  const [drink, setDrink] = useState<DrinkId>(initial?.drink ?? 'water')
  const [amount, setAmount] = useState(initial?.amountMl ?? 250)
  const [amountTouched, setAmountTouched] = useState(!!entry)
  const [ago, setAgo] = useState(0)
  const [daypart, setDaypart] = useState('12:00')
  const [editedTime, setEditedTime] = useState(() => (entry ? Date.parse(entry.loggedAt) : 0))

  const chooseDrink = (id: DrinkId) => {
    setDrink(id)
    if (!amountTouched) setAmount(drinkInfo(id).defaultMl)
  }
  const chooseAmount = (ml: number) => {
    setAmount(Math.min(MAX_ML, Math.max(minMl(units), ml)))
    setAmountTouched(true)
  }
  const loggedAt = () => {
    if (entry) return new Date(editedTime)
    if (backfill) return dayTime(targetDay, daypart, settings.dayStart)
    return new Date(Date.now() - ago * MINUTE)
  }

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'))
  const save = () => {
    if (entry) {
      useApp.getState().updateEntry(entry.id, { drink, amountMl: amount, loggedAt: loggedAt() })
      haptic.tap()
    } else {
      logWithUndo({ drink, amountMl: amount, loggedAt: loggedAt() })
    }
    close()
  }
  const remove = () => {
    if (entry) deleteWithUndo(entry)
    close()
  }

  const title = entry ? t('Eintrag bearbeiten', 'Edit drink') : backfill ? t('Getränk nachtragen', 'Add past drink') : t('Getränk hinzufügen', 'Add drink')
  const title2 = entryTitle(amount, drink, units)

  return (
    <View className="flex-1 bg-card">
      <View>
        <SheetHeader title={title} description={entry || backfill ? longDate(keyDate(targetDay)) : undefined} />
        <Button variant="ghost" size="icon" icon={X} accessibilityLabel={t('Schließen', 'Close')} onPress={close} className="absolute top-3 right-3" />
      </View>
      {/* nestedScrollEnabled lets the Android sheet scroll its content first and only close from the top. */}
      <ScrollView className="flex-1" contentContainerClassName="gap-7 px-5 pb-6" keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        <Section title={t('Getränk', 'Drink')}>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('Getränk', 'Drink')} className="-m-1 flex-row flex-wrap">
            {DRINK_LIST.map((d) => (
              <DrinkTile key={d.id} drink={d.id} selected={d.id === drink} onPress={() => chooseDrink(d.id)} />
            ))}
          </View>
          <FactorNote drink={drink} amount={amount} units={units} />
        </Section>

        <Section title={t('Menge', 'Amount')}>
          <ToggleGroup
            accessibilityLabel={t('Menge', 'Amount')}
            options={PRESETS.map((p) => ({ value: String(p.ml), label: `${p.name()} ${amountLabel(p.ml, units)}` }))}
            value={String(amount)}
            onValueChange={(v) => chooseAmount(Number(v))}
          />
          <Stepper
            value={amount}
            min={minMl(units)}
            max={MAX_ML}
            format={(v) => amountLabel(v, units)}
            onChange={(next) => chooseAmount(stepVolume(amount, units, next > amount ? 1 : -1))}
            accessibilityLabel={t('Menge', 'Amount')}
            decrementLabel={t('Weniger', 'Less')}
            incrementLabel={t('Mehr', 'More')}
            className="rounded-card bg-muted p-2"
          />
        </Section>

        <Section title={t('Uhrzeit', 'Time')}>
          {entry ? (
            <EntryTime day={targetDay} dayStart={settings.dayStart} value={editedTime} onChange={setEditedTime} />
          ) : backfill ? (
            <ToggleGroup
              accessibilityLabel={t('Uhrzeit', 'Time')}
              options={DAYPARTS.map((p) => ({ value: p.time, label: `${p.name()} ${p.time}` }))}
              value={daypart}
              onValueChange={setDaypart}
            />
          ) : (
            <ToggleGroup
              accessibilityLabel={t('Uhrzeit', 'Time')}
              options={AGO.map((m) => ({ value: String(m), label: agoLabel(m) }))}
              value={String(ago)}
              onValueChange={(v) => setAgo(Number(v))}
            />
          )}
        </Section>
      </ScrollView>

      <View className="gap-2 border-t border-border px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) + 4 }}>
        <Button size="lg" icon={Check} onPress={save} accessibilityLabel={entry ? t('Speichern', 'Save') : t(`${title2} hinzufügen`, `Add ${title2}`)}>
          {entry ? t('Speichern', 'Save') : t(`${title2} hinzufügen`, `Add ${title2}`)}
        </Button>
        {entry && (
          <Button variant="destructive" icon={Trash2} onPress={remove}>
            {t('Eintrag löschen', 'Delete drink')}
          </Button>
        )}
      </View>
    </View>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text variant="headline" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  )
}

function DrinkTile({ drink, selected, onPress }: { drink: DrinkId; selected: boolean; onPress: () => void }) {
  return (
    <View className="w-1/4 p-1">
      <PressableScale
        haptic="select"
        accessibilityRole="radio"
        aria-checked={selected}
        accessibilityLabel={drinkName(drink)}
        onPress={onPress}
        className={cn('min-h-[88px] items-center justify-center gap-1.5 rounded-chip border-2 px-1 py-2', selected ? 'border-primary bg-secondary' : 'border-transparent bg-muted')}
      >
        <View className="size-11 items-center justify-center rounded-full border border-foreground/10" style={{ backgroundColor: drinkTint(drink, selected ? 'CC' : '66') }}>
          <Icon as={drinkIcon(drink)} size={22} />
        </View>
        <Text variant="caption" className={cn('text-center text-[12px] leading-[15px] text-foreground', selected && 'font-sans-extrabold')}>
          {drinkName(drink)}
        </Text>
        {selected && (
          <View className="absolute top-1.5 right-1.5 size-5 items-center justify-center rounded-full bg-primary">
            <Icon as={Check} size={13} strokeWidth={3.5} color="primaryForeground" />
          </View>
        )}
      </PressableScale>
    </View>
  )
}

/** Transparent hydration factor: "Milch zählt 120 % · 250 ml zählen als 300 ml". */
function FactorNote({ drink, amount, units }: { drink: DrinkId; amount: number; units: Units }) {
  const factor = drinkInfo(drink).factor
  const counts = effectiveMl({ drink, amountMl: amount })
  const why =
    factor > 1
      ? t(`${amountLabel(amount, units)} zählen als ${amountLabel(counts, units)}. Hydriert laut Studien länger als Wasser.`, `${amountLabel(amount, units)} count as ${amountLabel(counts, units)}. Studies show it hydrates longer than water.`)
      : factor < 1
        ? t(`${amountLabel(amount, units)} zählen als ${amountLabel(counts, units)}, weil feste Bestandteile drin sind.`, `${amountLabel(amount, units)} count as ${amountLabel(counts, units)} because of the solids.`)
        : t('Genauso viel wie Wasser.', 'Just like water.')
  return (
    <View className="flex-row gap-2.5 rounded-chip bg-water/10 px-3 py-2.5">
      <Icon as={Info} size={18} color="waterDeep" style={{ marginTop: 1 }} />
      <Text variant="caption" className="flex-1 text-[14px] leading-[19px] text-foreground">
        <Text className="font-sans-extrabold">{factorLabel(drink)}.</Text> {why}
      </Text>
    </View>
  )
}

/** Time of an existing entry in 15 minute steps, inside its day and never in the future. */
function EntryTime({ day, dayStart, value, onChange }: { day: string; dayStart: string; value: number; onChange: (ms: number) => void }) {
  const range = dayRange(day, dayStart)
  return (
    <Stepper
      value={value}
      step={15 * MINUTE}
      min={range.start.getTime()}
      max={Math.min(range.end.getTime() - MINUTE, Math.max(Date.now(), value))}
      format={timeLabel}
      onChange={onChange}
      accessibilityLabel={t('Uhrzeit', 'Time')}
      decrementLabel={t('15 Minuten früher', '15 minutes earlier')}
      incrementLabel={t('15 Minuten später', '15 minutes later')}
      className="rounded-card bg-muted p-2"
    />
  )
}

function agoLabel(minutes: number) {
  if (minutes === 0) return t('Jetzt', 'Now')
  if (minutes < 60) return t(`vor ${minutes} Min.`, `${minutes} min ago`)
  return t(`vor ${minutes / 60} Std.`, `${minutes / 60} h ago`)
}

const minMl = (units: Units) => (units === 'oz' ? 30 : 50)

/** The most recent drink, to prefill the sheet with what the user usually has. */
function lastDrink(): DrinkEntry | undefined {
  return activeEntries(useApp.getState().entries).reduce<DrinkEntry | undefined>((last, e) => (!last || e.loggedAt > last.loggedAt ? e : last), undefined)
}
