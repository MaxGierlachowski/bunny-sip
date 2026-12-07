import { router } from 'expo-router'
import { Trash2 } from 'lucide-react-native'
import { Pressable, View } from 'react-native'
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable'
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, type SharedValue } from 'react-native-reanimated'
import { drinkInfo, effectiveMl, type DrinkEntry, type Units } from '@shared/index.ts'
import { Icon, Text } from '@/components/ui'
import { t } from '@/lib/lang'
import { drinkIcon, drinkTint } from './drink-icons'
import { amountLabel, drinkName, entryTitle, timeLabel } from './format'
import { deleteWithUndo } from './log'

/**
 * One drink in a day's list: icon, amount, drink, time. Tap edits, swipe left (or long press, or the
 * screen reader "Delete" action) deletes with undo.
 */
export function EntryRow({ entry, units }: { entry: DrinkEntry; units: Units }) {
  const Glyph = drinkIcon(entry.drink)
  const counts = effectiveMl(entry)
  const title = entryTitle(entry.amountMl, entry.drink, units)
  const time = timeLabel(entry.loggedAt)
  const remove = () => deleteWithUndo(entry)

  return (
    <Animated.View entering={FadeIn.duration(250)} exiting={FadeOut.duration(150)} layout={LinearTransition.duration(220)}>
      <ReanimatedSwipeable
        friction={1.6}
        rightThreshold={72}
        overshootRight={false}
        onSwipeableOpen={remove}
        renderRightActions={(progress) => <DeleteAction progress={progress} />}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${time}`}
          accessibilityHint={t('Tippen zum Bearbeiten', 'Tap to edit')}
          accessibilityActions={[{ name: 'delete', label: t('Löschen', 'Delete') }]}
          onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && remove()}
          onPress={() => router.push({ pathname: '/entry/[id]', params: { id: entry.id } })}
          onLongPress={remove}
          className="min-h-16 flex-row items-center gap-3 bg-card px-4 py-3 active:bg-muted"
        >
          <View className="size-11 items-center justify-center rounded-chip" style={{ backgroundColor: drinkTint(entry.drink) }}>
            <Icon as={Glyph} size={22} />
          </View>
          <View className="flex-1 gap-0.5">
            <Text variant="body" className="font-sans-bold">
              {amountLabel(entry.amountMl, units)} <Text className="font-sans text-muted-foreground">{drinkName(entry.drink)}</Text>
            </Text>
            {drinkInfo(entry.drink).factor !== 1 && (
              <Text variant="caption">{t(`zählt als ${amountLabel(counts, units)}`, `counts as ${amountLabel(counts, units)}`)}</Text>
            )}
          </View>
          <Text variant="caption" className="text-[15px]" style={{ fontVariant: ['tabular-nums'] }}>
            {time}
          </Text>
        </Pressable>
      </ReanimatedSwipeable>
    </Animated.View>
  )
}

/** Red "Delete" behind the row, only drawn while swiping (no sliver at the card edge). */
function DeleteAction({ progress }: { progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: progress.get() > 0.01 ? 1 : 0 }))
  return (
    <Animated.View style={style} className="w-32 flex-row items-center justify-center gap-2 bg-destructive" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Icon as={Trash2} color="card" size={20} />
      <Text variant="label" className="text-card">
        {t('Löschen', 'Delete')}
      </Text>
    </Animated.View>
  )
}
