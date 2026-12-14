import { isBuddy, type Buddy } from '@/components/bunny/shapes'
import { usePlus } from '@/features/plus/state'
import { useApp } from '@/store'

/** The drink buddy drawn instead of the bunny: only while Plus is active, the bunny again when it ends. */
export function useBuddy(): Buddy | null {
  const plus = usePlus()
  const buddy = useApp((s) => s.settings.buddy)
  return plus && isBuddy(buddy) ? buddy : null
}
