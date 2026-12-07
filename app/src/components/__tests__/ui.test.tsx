import { fireEvent, render, screen } from '@testing-library/react-native'
import * as Haptics from 'expo-haptics'
import { useState } from 'react'
import { Button } from '../ui/button'
import { ListRow } from '../ui/list-row'
import { Stepper } from '../ui/stepper'

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}))

beforeEach(() => jest.clearAllMocks())

test('button presses with a light haptic', async () => {
  const onPress = jest.fn()
  await render(<Button onPress={onPress}>Add drink</Button>)
  await fireEvent.press(screen.getByRole('button', { name: 'Add drink' }))
  expect(onPress).toHaveBeenCalledTimes(1)
  expect(Haptics.impactAsync).toHaveBeenCalled()
})

test('disabled and loading buttons do not press', async () => {
  const onPress = jest.fn()
  await render(
    <>
      <Button disabled onPress={onPress}>
        Save
      </Button>
      <Button loading onPress={onPress} accessibilityLabel="Saving" />
    </>,
  )
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Saving' }))
  expect(onPress).not.toHaveBeenCalled()
  expect(screen.getByRole('button', { name: 'Saving' })).toBeBusy()
})

function GoalStepper() {
  const [goal, setGoal] = useState(1950)
  return <Stepper value={goal} onChange={setGoal} step={50} min={500} max={2000} format={(v) => `${v} ml`} accessibilityLabel="Daily goal" />
}

test('stepper steps, clamps and ticks the selection haptic', async () => {
  await render(<GoalStepper />)
  const plus = screen.getByRole('button', { name: 'Increase' })
  await fireEvent.press(plus)
  expect(screen.getByText('2000 ml')).toBeOnTheScreen()
  expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1)
  expect(plus).toBeDisabled()

  await fireEvent.press(screen.getByRole('button', { name: 'Decrease' }))
  expect(screen.getByText('1950 ml')).toBeOnTheScreen()
  expect(Haptics.selectionAsync).toHaveBeenCalledTimes(2)
})

test('stepper is adjustable for screen readers', async () => {
  await render(<GoalStepper />)
  const adjustable = screen.getByRole('adjustable', { name: 'Daily goal' })
  await fireEvent(adjustable, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } })
  expect(screen.getByText('1900 ml')).toBeOnTheScreen()
})

test('a toggle row is one switch: the whole row flips it, the inner switch is hidden', async () => {
  function Row() {
    const [on, setOn] = useState(false)
    return <ListRow title="Haptics" subtitle="Gentle vibration" toggle={{ value: on, onValueChange: setOn }} />
  }
  await render(<Row />)
  const row = screen.getByRole('switch', { name: 'Haptics, Gentle vibration' })
  expect(row).not.toBeChecked()
  await fireEvent.press(row)
  expect(screen.getByRole('switch', { name: 'Haptics, Gentle vibration' })).toBeChecked()
  expect(screen.getAllByRole('switch')).toHaveLength(1)
})
