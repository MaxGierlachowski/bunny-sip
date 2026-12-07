import { useLocalSearchParams } from 'expo-router'
import { DrinkForm } from '@/features/today/drink-form'

/** Drink sheet (form sheet). `?day=YYYY-MM-DD` backfills another day. */
export default function DrinkSheet() {
  const { day } = useLocalSearchParams<{ day?: string }>()
  return <DrinkForm day={day} />
}
