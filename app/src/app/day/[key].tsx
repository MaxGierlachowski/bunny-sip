import { useLocalSearchParams } from 'expo-router'
import { DayScreen } from '@/features/history/day-screen'

/** One day's drinks with editing and backfill. */
export default function Day() {
  const { key } = useLocalSearchParams<{ key: string }>()
  return <DayScreen dayKey={key} />
}
