import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Toaster } from '../ui/toaster'
import { toast, undoToast, UNDO_DURATION_MS } from '@/lib/toast'

test('undo toast runs onUndo once and closes', async () => {
  const onUndo = jest.fn(() => toast('Undone'))
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <Toaster />
    </SafeAreaProvider>,
  )
  await act(async () => {
    undoToast('Added 250 ml', onUndo)
  })
  expect(UNDO_DURATION_MS).toBe(8000)
  await fireEvent.press(screen.getByText('Undo'))
  expect(onUndo).toHaveBeenCalledTimes(1)
  expect(await screen.findByText('Undone')).toBeOnTheScreen()
})
