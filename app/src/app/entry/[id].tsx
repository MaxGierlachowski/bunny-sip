import { useLocalSearchParams } from 'expo-router'
import { EditEntry } from '@/features/today/edit-entry'

/** Edit one drink (form sheet). */
export default function EntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <EditEntry id={id} />
}
