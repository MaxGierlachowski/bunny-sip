import { Gift, HandHeart, UserMinus } from 'lucide-react-native'
import { useState } from 'react'
import { View } from 'react-native'
import { MAX_GIFT, PATH_DAYS, type Friend, type FriendStatus, type Units } from '@shared/index.ts'
import { Button, Chip, Input, Sheet, Text } from '@/components/ui'
import type { CloseSheet } from '@/components/ui/sheet'
import { BunnyThumb } from '@/features/burrow/bunny-thumb'
import { errorText } from '@/features/sync/AccountScreen'
import { ApiError } from '@/lib/api'
import { haptic } from '@/lib/haptics'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { syncNow } from '@/lib/sync'
import { useWallet } from '@/store'
import { todayMl, weekWalked } from './compare'
import { nudgeFriend, removeFriend, sendGift } from './data'
import { CoinAmount, daysLabel, goalCount, volumeOfGoal } from './parts'

const PRESETS = [10, 25, 50, 100]

type Step = 'main' | 'gift' | 'remove'

/** A friend up close: bigger bunny, their numbers, and gifting, nudging or removing them. */
export function FriendSheet({ friend, me, units, onClose }: { friend: Friend; me: FriendStatus; units: Units; onClose: () => void }) {
  const { balance } = useWallet()
  const [step, setStep] = useState<Step>('main')
  const [amount, setAmount] = useState<number | null>(null)
  const [custom, setCustom] = useState('')
  const [busy, setBusy] = useState(false)
  const name = friend.name
  const max = Math.min(MAX_GIFT, balance)
  const valid = amount !== null && amount >= 1 && amount <= max

  const run = async (work: () => Promise<unknown>, done: () => void, failed?: (e: unknown) => string | null) => {
    setBusy(true)
    try {
      await work()
      done()
    } catch (e) {
      toast.error(failed?.(e) ?? errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const gift = (close: CloseSheet) =>
    run(
      () => sendGift(friend.id, amount!),
      () => {
        haptic.success()
        close(() => toast(t(`${amount} Münzen sind auf dem Weg zu ${name} 💝`, `${amount} coins are on their way to ${name} 💝`)))
      },
      (e) => {
        if (!(e instanceof ApiError && e.code === 'INSUFFICIENT_COINS')) return null
        // The server counts the coins from the last sync: catch it up for the next try.
        void syncNow()
        return t('Dafür reichen deine Münzen gerade nicht.', "You don't have enough coins for that right now.")
      },
    )

  const nudge = () =>
    run(
      () => nudgeFriend(friend.id),
      () => {
        haptic.tap()
        toast(t(`${name} wurde sanft angestupst 🐾`, `You gave ${name} a gentle nudge 🐾`))
      },
      (e) =>
        e instanceof ApiError && e.kind === 'rateLimited'
          ? t(`${name} wurde gerade erst angestupst. In einer Stunde geht es wieder.`, `${name} was nudged just now. Try again in an hour.`)
          : null,
    )

  const remove = (close: CloseSheet) => run(() => removeFriend(friend.id), () => close(() => toast(t(`${name} ist nicht mehr in deiner Liste`, `${name} is no longer on your list`))))

  const pick = (value: number) => {
    setAmount(value)
    setCustom('')
  }
  const typeAmount = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 4)
    setCustom(digits)
    setAmount(digits ? Number(digits) : null)
  }

  const title = step === 'gift' ? t(`${amount} Münzen an ${name} schenken?`, `Send ${amount} coins to ${name}?`) : step === 'remove' ? t(`${name} wirklich entfernen?`, `Remove ${name}?`) : name
  const description =
    step === 'remove'
      ? t('Ihr seht dann eure Schlucke nicht mehr. Ihr könnt euch jederzeit wieder finden.', "You won't see each other's sips anymore. You can always find each other again.")
      : step === 'gift'
        ? t(`Du hast danach noch ${balance - (amount ?? 0)} Münzen.`, `You will have ${balance - (amount ?? 0)} coins left.`)
        : friend.bunnyName

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={title}
      description={description}
      closeLabel={t('Schließen', 'Close')}
      footer={(close) =>
        step === 'main' ? null : (
          <View className="gap-2">
            {step === 'gift' ? (
              <Button icon={Gift} loading={busy} onPress={() => void gift(close)}>
                {t('Ja, schenken', 'Yes, send')}
              </Button>
            ) : (
              <Button variant="destructive" icon={UserMinus} loading={busy} onPress={() => void remove(close)}>
                {t('Entfernen', 'Remove')}
              </Button>
            )}
            <Button variant="outline" onPress={() => setStep('main')}>
              {t('Abbrechen', 'Cancel')}
            </Button>
          </View>
        )
      }
    >
      {step === 'main' ? (
        <>
          <View className="items-center">
            <View className="size-40 items-center justify-center rounded-full bg-secondary">
              <BunnyThumb outfit={friend.outfit} fur={friend.fur} buddy={friend.buddy} size={120} />
            </View>
          </View>
          <Stats status={friend.status} balance={friend.balance} me={me} units={units} />

          <View className="gap-3">
            <Text variant="label">{t('Münzen schenken', 'Send coins')}</Text>
            <View className="flex-row flex-wrap gap-2">
              {PRESETS.map((value) => (
                <Chip key={value} role="radio" label={String(value)} selected={amount === value && !custom} disabled={value > max} onPress={() => pick(value)} />
              ))}
            </View>
            <Input
              label={t('Eigene Menge', 'Custom amount')}
              value={custom}
              onChangeText={typeAmount}
              keyboardType="number-pad"
              hint={t(`Du hast ${balance} Münzen`, `You have ${balance} coins`)}
              error={amount !== null && !valid ? (balance ? t(`Zwischen 1 und ${max} Münzen`, `Between 1 and ${max} coins`) : t('Sammle erst Münzen auf dem Wochenpfad.', 'Collect coins on the weekly trail first.')) : undefined}
            />
            <Button icon={Gift} disabled={!valid} onPress={() => setStep('gift')}>
              {valid ? t(`${amount} Münzen schenken`, `Send ${amount} coins`) : t('Münzen schenken', 'Send coins')}
            </Button>
          </View>

          <View className="gap-2">
            <Button variant="secondary" icon={HandHeart} loading={busy} onPress={() => void nudge()}>
              {t('Anstupsen', 'Nudge')}
            </Button>
            <Button variant="ghost" icon={UserMinus} onPress={() => setStep('remove')}>
              {t('Entfernen', 'Remove')}
            </Button>
          </View>
        </>
      ) : (
        <View className="items-center py-2">
          <BunnyThumb outfit={friend.outfit} fur={friend.fur} buddy={friend.buddy} size={96} />
        </View>
      )}
    </Sheet>
  )
}

function Stats({ status, balance, me, units }: { status: FriendStatus | null; balance: number; me: FriendStatus; units: Units }) {
  const tiles = [
    { label: t('Heute', 'Today'), value: status ? volumeOfGoal(todayMl(status, me.dayKey), status.goalMl, units) : '–' },
    { label: t('Woche', 'Week'), value: status ? `${goalCount(weekWalked(status, me.weekKey))} / ${PATH_DAYS}` : '–' },
    { label: t('Serie', 'Streak'), value: status ? daysLabel(status.streakDays) : '–' },
  ]
  return (
    <View className="flex-row flex-wrap gap-2">
      {tiles.map((tile) => (
        <View key={tile.label} accessible accessibilityLabel={`${tile.label}: ${tile.value}`} className="min-w-[45%] flex-1 gap-0.5 rounded-chip bg-muted px-3 py-2.5">
          <Text variant="caption">{tile.label}</Text>
          <Text variant="label">{tile.value}</Text>
        </View>
      ))}
      <View accessible accessibilityLabel={t(`Münzen: ${balance}`, `Coins: ${balance}`)} className="min-w-[45%] flex-1 gap-0.5 rounded-chip bg-muted px-3 py-2.5">
        <Text variant="caption">{t('Münzen', 'Coins')}</Text>
        <CoinAmount amount={balance} />
      </View>
    </View>
  )
}
