import { useFocusEffect } from 'expo-router'
import { Send } from 'lucide-react-native'
import { useCallback, useState } from 'react'
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { SupportMessage } from '@shared/index.ts'
import { Bunny } from '@/components/bunny/Bunny'
import { Button, ScreenScroll, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useThemeColors } from '@/theme/colors'
import { loadMessages, sendMessage, useSupport } from './data'

const POLL_MS = 6000

/** Chat with the Bunny Sip team: own bubbles on the right, team replies on the left, reloaded while open. */
export function SupportScreen() {
  const insets = useSafeAreaInsets()
  const colors = useThemeColors()
  const messages = useSupport((s) => s.messages)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  useFocusEffect(
    useCallback(() => {
      const load = () => loadMessages().catch(() => undefined)
      void load()
      const timer = setInterval(load, POLL_MS)
      return () => clearInterval(timer)
    }, []),
  )

  const send = async () => {
    const message = text.trim()
    if (!message || sending) return
    setSending(true)
    try {
      await sendMessage(message)
      setText('')
    } catch {
      toast.error(t('Nachricht ist nicht angekommen. Versuch es gleich nochmal.', "Your message didn't go through. Please try again."))
    } finally {
      setSending(false)
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-background">
      <ScreenScroll
        back
        title={t('Schreib uns', 'Message us')}
        subtitle={t('Hier antworten Menschen, meist innerhalb eines Tages.', 'Real people answer here, usually within a day.')}
        contentContainerClassName="gap-2.5 px-5"
      >
        <Bubble text={t('Hallo! Wobei können wir helfen? Erzähl uns gern auch, was dir fehlt oder was dich stört.', 'Hi! How can we help? Feel free to tell us what you miss or what bugs you, too.')} fromTeam author="Bunny Sip" />
        {messages.map((m) => (
          <Bubble key={m.id} {...m} />
        ))}
        {messages.length === 0 && (
          <View className="items-center pt-6">
            <Bunny mood="happy" size={120} decorative />
          </View>
        )}
      </ScreenScroll>
      <View className="flex-row items-end gap-2.5 border-t border-border bg-card px-3 pt-2.5" style={{ paddingBottom: Math.max(insets.bottom, 10) }}>
        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          maxLength={4000}
          placeholder={t('Nachricht schreiben …', 'Write a message …')}
          placeholderTextColor={colors.mutedForeground}
          selectionColor={colors.primary}
          accessibilityLabel={t('Nachricht', 'Message')}
          className="max-h-32 min-h-12 flex-1 rounded-[24px] bg-muted px-[18px] py-3 font-sans text-[16px] text-foreground"
        />
        <Button size="icon" icon={Send} loading={sending} disabled={!text.trim()} accessibilityLabel={t('Senden', 'Send')} onPress={() => void send()} />
      </View>
    </KeyboardAvoidingView>
  )
}

function Bubble({ text, fromTeam, author, at }: Pick<SupportMessage, 'text' | 'fromTeam' | 'author'> & { at?: number }) {
  const time = at ? new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : null
  return (
    <View className={cn('max-w-[85%] gap-1', fromTeam ? 'self-start' : 'self-end')}>
      <View className={cn('px-3.5 py-3', fromTeam ? 'rounded-[20px] rounded-bl-[6px] bg-card shadow-soft dark:border dark:border-border dark:shadow-none' : 'rounded-[20px] rounded-br-[6px] bg-primary')}>
        <Text className={cn('text-[16px] leading-[22px]', !fromTeam && 'text-primary-foreground')} selectable>
          {text}
        </Text>
      </View>
      {(time || author) && (
        <Text variant="caption" className={cn('text-[12px] leading-[16px]', !fromTeam && 'text-right')}>
          {[fromTeam ? author : null, time].filter(Boolean).join(' · ')}
        </Text>
      )}
    </View>
  )
}
