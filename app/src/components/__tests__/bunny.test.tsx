import { render, screen } from '@testing-library/react-native'
import { Bunny, MOODS, OUTFITS } from '../bunny/Bunny'
import { BunnyScene } from '../bunny/BunnyScene'
import { Glass } from '../bunny/Glass'

test.each(MOODS)('renders the %s bunny with a spoken mood', async (mood) => {
  await render(<Bunny mood={mood} />)
  expect(screen.getByRole('image')).toHaveAccessibleName(new RegExp(mood === 'thirsty' ? 'thirsty' : mood))
})

test('renders every outfit and ignores unknown ones', async () => {
  for (const outfit of [...OUTFITS, 'party-hat', null]) {
    await render(<Bunny mood="happy" outfit={outfit} />)
    expect(screen.getByRole('image')).toBeOnTheScreen()
  }
})

test('a decorative bunny is hidden from screen readers', async () => {
  await render(<Bunny mood="happy" decorative />)
  expect(screen.queryByRole('image')).toBeNull()
})

test('re-renders on mood change and hop without errors', async () => {
  const { rerender } = await render(<Bunny mood="sleepy" hopKey={0} />)
  await rerender(<Bunny mood="celebrating" hopKey={1} />)
  expect(screen.getByRole('image')).toHaveAccessibleName('Bunny is celebrating')
})

test('glass describes its fill level', async () => {
  await render(<Glass progress={0.35} dropKey={0} />)
  expect(screen.getByRole('image')).toHaveAccessibleName('Glass 35 % full')
})

test('scene is one accessible summary', async () => {
  await render(<BunnyScene progress={0.5} mood="happy" width={360} />)
  expect(screen.getByRole('image')).toHaveAccessibleName('Bunny is happy. Glass 50 % full.')
})
