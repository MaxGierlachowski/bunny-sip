import { router } from 'expo-router'
import { Info, Send, X } from 'lucide-react-native'
import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bunny } from '@/components/bunny/Bunny'
import { Button, Icon, Input, SheetHeader, Text, ToggleGroup } from '@/components/ui'
import { currentRelease } from '@/lib/appUpdate'
import { t } from '@/lib/lang'
import { toast } from '@/lib/toast'
import { sendMessage } from './data'

type Kind = 'idea' | 'problem' | 'praise'

const KINDS: { value: Kind; label: () => string }[] = [
  { value: 'idea', label: () => t('Idee', 'Idea') },
  { value: 'problem', label: () => t('Problem', 'Problem') },
  { value: 'praise', label: () => t('Lob', 'Praise') },
]

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Feedback sheet: lands in the same support chat, with the kind and the app version in front. */
export function FeedbackSheet() {
  const insets = useSafeAreaInsets()
  const [kind, setKind] = useState<Kind>('idea')
  const [text, setText] = useState('')
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const emailError = email.trim() && !EMAIL.test(email.trim()) ? t('Diese Adresse sieht nicht ganz richtig aus.', "This address doesn't look quite right.") : undefined

  const send = async () => {
    if (!text.trim() || emailError || sending) return
    setSending(true)
    try {
      const label = KINDS.find((k) => k.value === kind)!.label()
      await sendMessage(`[Feedback · ${label} · Version ${currentRelease}]\n${text.trim()}`, email.trim())
      setSent(true)
    } catch {
      toast.error(t('Feedback ist nicht angekommen. Versuch es gleich nochmal.', "Your feedback didn't go through. Please try again."))
    } finally {
      setSending(false)
    }
  }

  const footer = { paddingBottom: Math.max(insets.bottom, 12) + 4 }

  if (sent) {
    return (
      <View className="flex-1 bg-card">
        <SheetHeader title="" />
        <View className="flex-1 items-center justify-center gap-3 px-6">
          <View className="items-center justify-end rounded-full bg-secondary" style={{ width: 160, height: 160 }}>
            <Bunny mood="celebrating" size={140} decorative />
          </View>
          <Text variant="title" className="text-center">
            {t('Danke dir!', 'Thank you!')}
          </Text>
          <Text className="text-center text-muted-foreground">
            {email.trim()
              ? t(`Deine Nachricht ist angekommen. Wir melden uns in der App und an ${email.trim()}.`, `Your message arrived. We'll answer in the app and at ${email.trim()}.`)
              : t('Deine Nachricht ist angekommen. Unsere Antwort findest du unter Einstellungen, Schreib uns.', "Your message arrived. You'll find our answer under Settings, Message us.")}
          </Text>
        </View>
        <View className="px-5 pt-3" style={footer}>
          <Button size="lg" variant="secondary" onPress={() => router.back()}>
            {t('Fertig', 'Done')}
          </Button>
        </View>
      </View>
    )
  }

  return (
    <View className="flex-1 bg-card">
      <View>
        <SheetHeader title={t('Feedback geben', 'Give feedback')} description={t('Was können wir besser machen? Jede Nachricht landet direkt bei uns.', 'What can we do better? Every message comes straight to us.')} />
        <Button variant="ghost" size="icon" icon={X} accessibilityLabel={t('Schließen', 'Close')} onPress={() => router.back()} className="absolute top-3 right-3" />
      </View>
      <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 pb-6" keyboardShouldPersistTaps="handled" nestedScrollEnabled>
        <ToggleGroup stretch accessibilityLabel={t('Art', 'Kind')} options={KINDS.map((k) => ({ value: k.value, label: k.label() }))} value={kind} onValueChange={setKind} />
        <Input
          label={t('Deine Nachricht', 'Your message')}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={4000}
          textAlignVertical="top"
          className="h-32 py-3"
          placeholder={t('Erzähl uns, was dir auffällt …', 'Tell us what you noticed …')}
        />
        <Input
          label={t('E-Mail für eine Antwort (optional)', 'E-mail for a reply (optional)')}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          error={emailError}
          hint={t('Nur für die Antwort. Wir schicken keine Werbung.', 'Only for the reply. We never send ads.')}
        />
        <View className="flex-row items-start gap-2.5 rounded-card bg-muted px-3.5 py-3">
          <Icon as={Info} size={18} color="mutedForeground" />
          <Text variant="caption" className="flex-1">
            {t('Wir senden die App Version mit, damit wir Probleme schneller finden.', 'We include the app version so we can find problems faster.')}
          </Text>
        </View>
      </ScrollView>
      <View className="border-t border-border px-5 pt-3" style={footer}>
        <Button size="lg" icon={Send} loading={sending} disabled={!text.trim() || !!emailError} onPress={() => void send()}>
          {t('Senden', 'Send')}
        </Button>
      </View>
    </View>
  )
}
