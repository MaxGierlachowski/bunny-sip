import { useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { EMOTE_IDS, type EmoteId } from '@shared/index.ts'
import { PlusBadge } from '@/features/plus/plus-badge'
import { PressableScale, Text } from '@/components/ui'
import { BunnyThumb } from '@/features/burrow/bunny-thumb'
import { outfitName } from '@/features/burrow/outfits'
import { openPlus } from '@/features/plus/state'
import { PURCHASES } from '@/lib/flags'
import { t } from '@/lib/lang'
import { cn } from '@/lib/utils'

/** How long an emote pose stays on. */
export const EMOTE_MS = 2500
const HINT_MS = 4000
const CHOICES = ['hop', ...EMOTE_IDS] as const
export type EmoteChoice = (typeof CHOICES)[number]

/**
 * Tapping the bunny on Today. Plus: the picker opens and the chosen emote shows for 2.5 s with a hop; after every
 * third drink the bunny reacts on its own. Free: just the hop and, for a moment, a small Plus hint.
 */
export function useEmotes(plus: boolean, logKey = 0) {
  const [emote, setEmote] = useState<EmoteId | null>(null)
  const [hops, setHops] = useState(0)
  const [picker, setPicker] = useState(false)
  const [hint, setHint] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const firstLog = useRef(logKey)

  const play = (choice: EmoteChoice) => {
    setPicker(false)
    setHops((h) => h + 1)
    clearTimeout(timer.current)
    if (choice === 'hop') return setEmote(null)
    setEmote(choice)
    timer.current = setTimeout(() => setEmote(null), EMOTE_MS)
  }

  useEffect(() => {
    if (!plus || logKey === firstLog.current || logKey % 3) return
    const id = setTimeout(() => play(EMOTE_IDS[(logKey / 3) % EMOTE_IDS.length]), 700)
    return () => clearTimeout(id)
    // Only a new drink starts the reaction.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logKey])

  useEffect(() => {
    if (!hint) return
    const id = setTimeout(() => setHint(false), HINT_MS)
    return () => clearTimeout(id)
  }, [hint])
  useEffect(() => () => clearTimeout(timer.current), [])

  const tapBunny = () => {
    if (plus) return setPicker((open) => !open)
    setHops((h) => h + 1)
    setHint(PURCHASES)
  }
  return { emote, hops, picker, hint, play, tapBunny, closePicker: () => setPicker(false) }
}

/** "Mümmel zwinkert dir zu." while an emote is on. */
export function emoteLine(emote: EmoteId, name: string): string {
  switch (emote) {
    case 'wink':
      return t(`${name} zwinkert dir zu.`, `${name} winks at you.`)
    case 'love':
      return t(`${name} wirft dir ein Küsschen zu.`, `${name} blows you a kiss.`)
    case 'wave':
      return t(`${name} winkt dir zu.`, `${name} waves at you.`)
  }
}

/** The speech bubble over the bunny with the four reactions (Doop EmotePicker). */
export function EmotePicker({ fur, current, onPick, onClose }: { fur?: string | null; current: EmoteId | null; onPick: (choice: EmoteChoice) => void; onClose: () => void }) {
  return (
    <>
      <Pressable accessibilityLabel={t('Emotes schließen', 'Close emotes')} onPress={onClose} style={{ position: 'absolute', inset: 0 }} />
      <View accessibilityRole="menu" accessibilityLabel="Emotes" className="absolute top-2 right-0 left-0 items-center">
        <View className="flex-row gap-1 rounded-card bg-card px-2 py-2 shadow-soft dark:border dark:border-border">
          {CHOICES.map((choice) => {
            const selected = (current ?? 'hop') === choice
            return (
              <PressableScale key={choice} haptic="select" accessibilityRole="menuitem" accessibilityLabel={outfitName(choice)} onPress={() => onPick(choice)} className="w-[68px] items-center gap-1">
                <View className={cn('size-[52px] items-center justify-center overflow-hidden rounded-full border-2 bg-secondary', selected ? 'border-plus' : 'border-transparent')}>
                  <View style={{ marginTop: 18 }}>
                    <BunnyThumb outfit={null} fur={fur} emote={choice === 'hop' ? null : choice} size={56} />
                  </View>
                </View>
                <Text className={cn('font-sans-bold text-[12px] leading-[15px]', selected && 'text-plus')}>{outfitName(choice)}</Text>
              </PressableScale>
            )
          })}
        </View>
        <View className="-mt-1.5 size-3 rotate-45 bg-card" />
      </View>
    </>
  )
}

/** A free user's tap on the bunny: a small hint that emotes come with Plus. */
export function EmotePlusHint() {
  return (
    <View className="absolute top-3 right-0 left-0 items-center">
      <PressableScale
        haptic="select"
        accessibilityLabel={t('Emotes mit Plus', 'Emotes with Plus')}
        onPress={() => openPlus('emote')}
        className="flex-row items-center gap-2 rounded-full bg-card py-1.5 pr-3 pl-1.5 shadow-soft dark:border dark:border-border"
      >
        <PlusBadge className="self-center" />
        <Text className="font-sans-bold text-[13px] leading-[17px]">{t('Zwinkern, Küsschen und Winken', 'Wink, kiss and wave')}</Text>
      </PressableScale>
    </View>
  )
}
