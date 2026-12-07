import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Bunny } from '@/components/bunny/Bunny'
import { Input, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import type { StepProps } from './step'

/** Step 1: the bunny waves hello (paws up, one hop) and the user names it. */
export function HelloStep({ draft, update, onNext }: StepProps) {
  const [hop, setHop] = useState(0)
  const [waving, setWaving] = useState(true)
  useEffect(() => {
    const hopTimer = setTimeout(() => setHop(1), 350)
    const waveTimer = setTimeout(() => setWaving(false), 1800)
    return () => {
      clearTimeout(hopTimer)
      clearTimeout(waveTimer)
    }
  }, [])

  return (
    <View className="gap-6">
      <Pressable
        accessibilityRole="image"
        accessibilityLabel={t('Dein Hase winkt dir zu', 'Your bunny waves hello')}
        onPress={() => setHop((h) => h + 1)}
        className="items-center pt-2"
      >
        <View className="absolute bottom-3 size-52 rounded-full bg-secondary" />
        <Bunny mood={waving ? 'celebrating' : 'happy'} size={180} hopKey={hop} decorative />
      </Pressable>
      <View className="gap-2">
        <Text variant="display" className="text-center text-[34px] leading-[40px]">
          {t('Hallo!', 'Hello!')}
        </Text>
        <Text className="text-center text-muted-foreground">
          {t(
            'Ich bin dein Trink-Hase. Ich freue mich über jeden Schluck und erinnere dich sanft ans Trinken.',
            'I am your sip buddy. I cheer for every sip and gently remind you to drink.',
          )}
        </Text>
      </View>
      <Input
        label={t('Wie soll ich heißen?', 'What should I be called?')}
        value={draft.bunnyName}
        onChangeText={(bunnyName) => update({ bunnyName })}
        placeholder="Hops"
        maxLength={20}
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="next"
        onSubmitEditing={onNext}
      />
    </View>
  )
}
