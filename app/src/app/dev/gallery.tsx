import { Bell, Coffee, CupSoda, Droplet, GlassWater, Plus, Trash2 } from 'lucide-react-native'
import { useState, type ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bunny, EPIC_OUTFITS, FURS, MOODS, OUTFITS, type Fur, type Mood } from '@/components/bunny/Bunny'
import { BunnyScene } from '@/components/bunny/BunnyScene'
import { Confetti } from '@/components/bunny/Confetti'
import { Glass } from '@/components/bunny/Glass'
import { MonthCalendar, dayKey } from '@/components/charts/MonthCalendar'
import { WeekBars } from '@/components/charts/WeekBars'
import {
  Button,
  Card,
  CardDescription,
  CardTitle,
  EmptyState,
  Input,
  ListRow,
  ProgressBar,
  Separator,
  Sheet,
  Stepper,
  Switch,
  Text,
  ToggleGroup,
  Chip,
} from '@/components/ui'
import { BunnyThumb } from '@/features/burrow/bunny-thumb'
import { haptic } from '@/lib/haptics'
import { toast, undoToast } from '@/lib/toast'

/** Visual QA page: every design system component, mood, outfit and animation trigger. Route: /dev/gallery */
export default function Gallery() {
  const insets = useSafeAreaInsets()
  return (
    <ScrollView contentContainerClassName="gap-6 px-5" contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 48 }}>
      <View className="gap-1">
        <Text variant="display">Gallery</Text>
        <Text className="text-muted-foreground">Bunny Sip design system</Text>
      </View>
      <SceneDemo />
      <Section title="Moods">
        <View className="flex-row flex-wrap justify-between gap-y-4">
          {MOODS.map((mood) => (
            <Labeled key={mood} label={mood} width="48%">
              <Bunny mood={mood} size={140} />
            </Labeled>
          ))}
        </View>
      </Section>
      <Section title="Outfits">
        <View className="flex-row flex-wrap gap-y-3">
          {OUTFITS.map((outfit) => (
            <Labeled key={outfit} label={outfit} width="33.3%">
              <Bunny mood="happy" outfit={outfit} size={100} />
            </Labeled>
          ))}
        </View>
      </Section>
      <Section title="Fur">
        <View className="flex-row flex-wrap gap-y-3">
          {FURS.map((fur, i) => (
            <Labeled key={fur} label={fur} width="25%">
              <Bunny mood={MOODS[i]} fur={fur} size={76} />
            </Labeled>
          ))}
          {EPIC_OUTFITS.map((outfit, i) => (
            <Labeled key={outfit} label={`${outfit} ${FURS[(i + 1) % FURS.length]}`} width="25%">
              <Bunny mood="celebrating" outfit={outfit} fur={FURS[(i + 1) % FURS.length]} size={76} />
            </Labeled>
          ))}
        </View>
      </Section>
      <Section title="Thumbnails">
        <View className="flex-row flex-wrap justify-center gap-2">
          {OUTFITS.map((outfit, i) => (
            <BunnyThumb key={outfit} outfit={outfit} fur={FURS[i % FURS.length]} size={56} />
          ))}
        </View>
      </Section>
      <Section title="Glass">
        <View className="flex-row justify-between">
          {[0, 0.35, 0.7, 1].map((p) => (
            <Labeled key={p} label={`${p * 100} %`} width="24%">
              <Glass progress={p} width={76} />
            </Labeled>
          ))}
        </View>
        <View className="flex-row justify-center gap-6">
          <Labeled label="tea">
            <Glass progress={0.55} width={76} liquidColor="#C98A4B" />
          </Labeled>
          <Labeled label="juice">
            <Glass progress={0.8} width={76} liquidColor="#FFB347" />
          </Labeled>
        </View>
      </Section>
      <Charts />
      <TypeRamp />
      <Buttons />
      <Controls />
      <Card>
        <EmptyState title="No sips yet today" message="Bunny's ready when you are." actionLabel="Log 250 ml" onAction={() => haptic.tap()} />
      </Card>
    </ScrollView>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text variant="title">{title}</Text>
      {children}
    </View>
  )
}

function Labeled({ label, width, children }: { label: string; width?: `${number}%`; children: ReactNode }) {
  return (
    <View className="items-center gap-1" style={{ width }}>
      {children}
      <Text variant="caption">{label}</Text>
    </View>
  )
}

function SceneDemo() {
  const [progress, setProgress] = useState(0.45)
  const [mood, setMood] = useState<Mood>('happy')
  const [hopKey, setHopKey] = useState(0)
  const [dropKey, setDropKey] = useState(0)
  const [burst, setBurst] = useState(0)
  const [fur, setFur] = useState<Fur>('snow')

  const log = () => {
    const next = Math.min(progress + 0.15, 1)
    setProgress(next)
    setDropKey((k) => k + 1)
    setHopKey((k) => k + 1)
    haptic.tap()
    if (next >= 1) {
      setMood('celebrating')
      setBurst((b) => b + 1)
      haptic.success()
    } else setMood('happy')
  }

  return (
    <Card className="overflow-hidden">
      <BunnyScene progress={progress} mood={mood} hopKey={hopKey} dropKey={dropKey} outfit="scarf" fur={fur} />
      <View className="items-center">
        <Text variant="number">{Math.round(progress * 2000)} ml</Text>
        <Text variant="caption">of 2000 ml</Text>
      </View>
      <View className="flex-row gap-2">
        <Button className="flex-1" icon={Droplet} onPress={log}>
          Log 300 ml
        </Button>
        <Button variant="secondary" size="md" onPress={() => setHopKey((k) => k + 1)}>
          Hop
        </Button>
      </View>
      <View className="flex-row gap-2">
        <Button variant="outline" size="sm" className="flex-1" onPress={() => setBurst((b) => b + 1)}>
          Confetti
        </Button>
        <Button variant="outline" size="sm" className="flex-1" onPress={() => setDropKey((k) => k + 1)}>
          Drop
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="flex-1"
          onPress={() => {
            setProgress(0)
            setMood('sleepy')
          }}
        >
          Reset
        </Button>
      </View>
      <ToggleGroup accessibilityLabel="Mood" options={MOODS.map((m) => ({ value: m, label: m }))} value={mood} onValueChange={setMood} />
      <ToggleGroup accessibilityLabel="Fur" options={FURS.map((f) => ({ value: f, label: f }))} value={fur} onValueChange={setFur} />
      <Confetti trigger={burst} />
    </Card>
  )
}

const week = [
  { label: 'Mo', value: 2100 },
  { label: 'Tu', value: 1650 },
  { label: 'We', value: 2300 },
  { label: 'Th', value: 900 },
  { label: 'Fr', value: 2000 },
  { label: 'Sa', value: 1400 },
  { label: 'Su', value: 1250, isToday: true },
]

function Charts() {
  const today = new Date(2026, 11, 7)
  const goalDays = [1, 2, 4, 5, 6].map((d) => dayKey(new Date(2026, 11, d)))
  return (
    <Section title="Charts">
      <Card>
        <CardTitle>This week</CardTitle>
        <WeekBars days={week} goal={2000} format={(v) => `${v} ml`} onPressDay={(i) => toast(`${week[i].label}: ${week[i].value} ml`)} />
      </Card>
      <Card>
        <CardTitle>December</CardTitle>
        <MonthCalendar month={today} today={dayKey(today)} goalDays={goalDays} locale="en-GB" onPressDay={(d) => toast(d)} />
      </Card>
    </Section>
  )
}

function TypeRamp() {
  return (
    <Section title="Type">
      <Card className="gap-2">
        <Text variant="display">1,250 ml</Text>
        <Text variant="title">Title Fredoka</Text>
        <Text variant="headline">Headline Nunito bold</Text>
        <Text>Body text in Nunito, warm and very readable at every size.</Text>
        <Text variant="label">Label for buttons</Text>
        <Text variant="caption">Caption, secondary information</Text>
        <Text variant="number">0123456789</Text>
      </Card>
    </Section>
  )
}

function Buttons() {
  return (
    <Section title="Buttons">
      <Card>
        <Button icon={Plus}>Add drink</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="destructive" icon={Trash2}>
          Delete entry
        </Button>
        <View className="flex-row flex-wrap items-center gap-2">
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button size="icon" accessibilityLabel="Add" icon={Plus} />
          <Button size="icon" variant="secondary" accessibilityLabel="Reminders" icon={Bell} />
        </View>
        <View className="flex-row gap-2">
          <Button className="flex-1" loading>
            Saving
          </Button>
          <Button className="flex-1" disabled>
            Disabled
          </Button>
        </View>
      </Card>
    </Section>
  )
}

function Controls() {
  const [name, setName] = useState('Hops')
  const [goal, setGoal] = useState(2000)
  const [units, setUnits] = useState<'ml' | 'oz'>('ml')
  const [reminders, setReminders] = useState(true)
  const [smart, setSmart] = useState(false)
  const [drinks, setDrinks] = useState<string[]>(['water'])
  const [sheet, setSheet] = useState(false)
  const toggleDrink = (d: string) => setDrinks((all) => (all.includes(d) ? all.filter((x) => x !== d) : [...all, d]))

  return (
    <Section title="Controls">
      <Card>
        <Input label="Bunny name" value={name} onChangeText={setName} placeholder="Hops" />
        <Input label="Amount" value="5000" error="Enter an amount between 1 and 2,000 ml." keyboardType="number-pad" />
      </Card>
      <Card>
        <CardTitle>Daily goal</CardTitle>
        <CardDescription>Tap minus or plus to adjust.</CardDescription>
        <Stepper value={goal} onChange={setGoal} step={50} min={500} max={5000} format={(v) => `${v} ml`} accessibilityLabel="Daily goal" />
        <ToggleGroup
          stretch
          accessibilityLabel="Units"
          options={[
            { value: 'ml', label: 'Millilitres' },
            { value: 'oz', label: 'Ounces' },
          ]}
          value={units}
          onValueChange={setUnits}
        />
        <View className="flex-row flex-wrap gap-2">
          {[
            { id: 'water', icon: GlassWater },
            { id: 'tea', icon: Coffee },
            { id: 'soda', icon: CupSoda },
          ].map((d) => (
            <Chip key={d.id} label={d.id} icon={d.icon} selected={drinks.includes(d.id)} onPress={() => toggleDrink(d.id)} />
          ))}
        </View>
        <ProgressBar value={0.62} accessibilityLabel="Today" />
        <ProgressBar value={1} color="mint" accessibilityLabel="Goal" />
      </Card>
      <Card className="gap-0 px-0 py-2">
        <ListRow
          icon={Bell}
          title="Reminders"
          subtitle="Every 90 minutes, 8:00 to 21:00"
          trailing={<Switch value={reminders} onValueChange={setReminders} accessibilityLabel="Reminders" />}
        />
        <Separator className="ml-17" />
        <ListRow title="Stop after goal" trailing={<Switch value={smart} onValueChange={setSmart} accessibilityLabel="Stop after goal" />} />
        <Separator className="ml-4" />
        <ListRow icon={Droplet} iconColor="waterDeep" title="250 ml water" subtitle="10:42" onPress={() => undoToast('Removed 250 ml', () => toast('Restored'))} />
        <Separator className="ml-4" />
        <ListRow title="Open sheet" onPress={() => setSheet(true)} />
      </Card>
      <Button variant="secondary" onPress={() => undoToast('Added 250 ml', () => toast('Undone'))}>
        Show undo toast
      </Button>
      <Sheet
        open={sheet}
        onOpenChange={setSheet}
        title="Add drink"
        description="Pick a cup and an amount."
        footer={<Button onPress={() => setSheet(false)}>Save</Button>}
      >
        <ToggleGroup
          accessibilityLabel="Amount"
          options={[
            { value: '50', label: 'Sip 50' },
            { value: '250', label: 'Glass 250' },
            { value: '300', label: 'Mug 300' },
            { value: '500', label: 'Bottle 500' },
          ]}
          value="250"
          onValueChange={() => undefined}
        />
      </Sheet>
    </Section>
  )
}
