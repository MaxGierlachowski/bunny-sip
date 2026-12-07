import { Bell, BellOff, Moon, Sparkles, Sunrise, Sunset } from 'lucide-react-native'
import { useState } from 'react'
import { parseTime, planReminders, type ReminderSettings, type Settings } from '@shared/index.ts'
import { Button, ListRow, Sheet, Stepper, Switch, Text, ToggleGroup } from '@/components/ui'
import { openSystemSettings, requestReminders, useNotificationPermission } from '@/features/reminders'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { useApp } from '@/store'
import { Block, formatClock, Section } from './parts'

type TimeKey = 'dayStart' | 'wake' | 'sleep'

const INTERVALS: ReminderSettings['intervalMin'][] = [60, 90, 120, 180]
const hours = (min: number) => t(`${String(min / 60).replace('.', ',')} h`, `${min / 60} h`)

/** Day start, wake and sleep time. */
export function RhythmSection() {
  const settings = useApp((s) => s.settings)
  const [editing, setEditing] = useState<TimeKey | null>(null)
  const rows: { key: TimeKey; icon: typeof Moon; title: string; step: number }[] = [
    { key: 'dayStart', icon: Sunset, title: t('Tag beginnt um', 'Day starts at'), step: 30 },
    { key: 'wake', icon: Sunrise, title: t('Aufstehen', 'Wake up'), step: 15 },
    { key: 'sleep', icon: Moon, title: t('Schlafenszeit', 'Bedtime'), step: 15 },
  ]
  const row = rows.find((r) => r.key === editing)
  return (
    <>
      <Section
        title={t('Tagesrhythmus', 'Daily rhythm')}
        footer={t(
          `Was du vor ${settings.dayStart} Uhr trinkst, zählt noch zum Vortag. Erinnerungen kommen nur zwischen Aufstehen und Schlafenszeit.`,
          `Drinks before ${settings.dayStart} still count for the day before. Reminders only come between wake-up and bedtime.`,
        )}
      >
        {rows.map((r) => (
          <ListRow
            key={r.key}
            icon={r.icon}
            iconColor="carrot"
            title={r.title}
            accessibilityLabel={`${r.title}, ${settings[r.key]}`}
            onPress={() => setEditing(r.key)}
            trailing={<Text className="font-sans-bold">{settings[r.key]}</Text>}
          />
        ))}
      </Section>
      {row && <TimeSheet title={row.title} step={row.step} timeKey={row.key} onClose={() => setEditing(null)} />}
    </>
  )
}

function TimeSheet({ title, step, timeKey, onClose }: { title: string; step: number; timeKey: TimeKey; onClose: () => void }) {
  const value = useApp((s) => s.settings[timeKey])
  const updateSettings = useApp((s) => s.updateSettings)
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={title}
      closeLabel={t('Schließen', 'Close')}
      footer={<Button onPress={onClose}>{t('Fertig', 'Done')}</Button>}
    >
      <Stepper
        value={parseTime(value)}
        step={step}
        onChange={(minutes) => updateSettings({ [timeKey]: formatClock(minutes) } as Partial<Settings>)}
        format={formatClock}
        accessibilityLabel={title}
        decrementLabel={t(`${step} Minuten früher`, `${step} minutes earlier`)}
        incrementLabel={t(`${step} Minuten später`, `${step} minutes later`)}
        className="py-4"
      />
    </Sheet>
  )
}

/** Reminders: on/off (asks the OS permission when turned on), interval, smart mode, permission hint. */
export function RemindersSection() {
  const settings = useApp((s) => s.settings)
  const entries = useApp((s) => s.entries)
  const updateSettings = useApp((s) => s.updateSettings)
  const permission = useNotificationPermission()
  const { enabled, intervalMin, smart } = settings.reminders
  const unsupported = permission === 'unsupported'
  const blocked = enabled && permission === 'denied'
  const setReminders = (patch: Partial<ReminderSettings>) => updateSettings({ reminders: { ...settings.reminders, ...patch } })

  const next = enabled && !blocked && !unsupported ? planReminders(settings, entries, new Date())[0] : undefined
  const subtitle = unsupported
    ? t('Gibt es in der App auf deinem Handy.', 'Available in the phone app.')
    : next
      ? t(`Nächste um ${formatClock(next.getHours() * 60 + next.getMinutes())}`, `Next at ${formatClock(next.getHours() * 60 + next.getMinutes())}`)
      : t('Sanfte Schluck-Erinnerungen von deinem Hasen', 'Gentle sip nudges from your bunny')

  const toggle = async (on: boolean) => {
    if (!on) return setReminders({ enabled: false })
    if (!(await requestReminders())) {
      toast(t('Mitteilungen sind aus. Du kannst sie in den Einstellungen erlauben.', 'Notifications are off. You can allow them in Settings.'))
    }
  }

  return (
    <Section title={t('Erinnerungen', 'Reminders')}>
      <ListRow
        icon={Bell}
        iconColor="primary"
        title={t('Erinnerungen', 'Reminders')}
        subtitle={subtitle}
        trailing={
          <Switch value={enabled} disabled={unsupported} onValueChange={(on) => void toggle(on)} accessibilityLabel={t('Erinnerungen', 'Reminders')} />
        }
      />
      {blocked && (
        <Block>
          <ListRow
            icon={BellOff}
            iconColor="destructive"
            title={t('Mitteilungen sind aus', 'Notifications are off')}
            subtitle={t('Erlaube Mitteilungen, damit dein Hase dich erinnern kann.', 'Allow notifications so your bunny can remind you.')}
            className="px-0"
          />
          <Button variant="outline" size="sm" onPress={() => void openSystemSettings()}>
            {t('Mitteilungseinstellungen öffnen', 'Open notification settings')}
          </Button>
        </Block>
      )}
      {enabled && (
        <Block>
          <Text variant="label">{t('Wie oft', 'How often')}</Text>
          <ToggleGroup
            stretch
            accessibilityLabel={t('Abstand zwischen Erinnerungen', 'Time between reminders')}
            value={String(intervalMin)}
            onValueChange={(v) => setReminders({ intervalMin: Number(v) as ReminderSettings['intervalMin'] })}
            options={INTERVALS.map((min) => ({ value: String(min), label: hours(min) }))}
          />
        </Block>
      )}
      {enabled && (
        <ListRow
          icon={Sparkles}
          iconColor="carrot"
          title={t('Schlau erinnern', 'Smart reminders')}
          subtitle={t('Pause nach einem Schluck, Ruhe, wenn das Ziel erreicht ist', 'Pause after a sip, quiet once the goal is reached')}
          trailing={<Switch value={smart} onValueChange={(v) => setReminders({ smart: v })} accessibilityLabel={t('Schlau erinnern', 'Smart reminders')} />}
        />
      )}
    </Section>
  )
}
