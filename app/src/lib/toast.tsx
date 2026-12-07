import { toast } from 'sonner-native'
import { Button } from '@/components/ui/button'

export { toast }

/** Undo stays visible this long (HIG: 6 to 10 s; undo must not depend on a short timer). */
export const UNDO_DURATION_MS = 8000

/**
 * Non-blocking "Added 250 ml · Undo" toast. `onUndo` runs once when Undo is tapped, then the toast closes.
 * Returns the toast id (pass it to toast.dismiss to close it early).
 */
export function undoToast(message: string, onUndo: () => void, { undoLabel = 'Undo' }: { undoLabel?: string } = {}) {
  const id = `undo-${Date.now()}-${Math.random()}`
  const undo = () => {
    toast.dismiss(id)
    onUndo()
  }
  return toast(message, {
    id,
    duration: UNDO_DURATION_MS,
    action: (
      <Button variant="secondary" size="sm" haptic="select" onPress={undo}>
        {undoLabel}
      </Button>
    ),
  })
}
