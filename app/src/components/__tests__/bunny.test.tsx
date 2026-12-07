import { render, screen } from '@testing-library/react-native'
import { Bunny, EPIC_OUTFITS, FURS, MOODS, OUTFITS } from '../bunny/Bunny'
import { BunnyScene } from '../bunny/BunnyScene'
import { Glass } from '../bunny/Glass'
import { furColors, furPalette, outfit as outfitLayers } from '../bunny/shapes'
import { BunnyThumb } from '@/features/burrow/bunny-thumb'

test.each(MOODS)('renders the %s bunny with a spoken mood', async (mood) => {
  await render(<Bunny mood={mood} />)
  expect(screen.getByRole('image')).toHaveAccessibleName(new RegExp(mood === 'thirsty' ? 'thirsty' : mood))
})

test('renders every outfit and ignores unknown ones', async () => {
  for (const outfit of [...OUTFITS, 'top-hat', null]) {
    await render(<Bunny mood="happy" outfit={outfit} />)
    expect(screen.getByRole('image')).toBeOnTheScreen()
  }
})

test('every outfit draws something and only epic outfits sparkle', () => {
  for (const name of OUTFITS) {
    const layers = outfitLayers(name)
    expect(layers.back.length + layers.neck.length + layers.front.length).toBeGreaterThan(0)
    expect(layers.sparkles.length > 0).toBe((EPIC_OUTFITS as readonly string[]).includes(name))
  }
})

test('fur palettes fall back to snow', () => {
  expect(furPalette('snow', 'light')).toBe(furColors.light)
  expect(furPalette('nope', 'dark')).toBe(furColors.dark)
  expect(furPalette(null, 'light')).toBe(furColors.light)
  expect(furPalette('toString', 'light')).toBe(furColors.light)
  expect(new Set(FURS.map((f) => furPalette(f, 'light').fur)).size).toBe(FURS.length)
})

test('renders every fur on the bunny and the thumbnail', async () => {
  for (const fur of [...FURS, 'mystery']) {
    await render(<Bunny mood="celebrating" outfit="wings" fur={fur} />)
    expect(screen.getByRole('image')).toBeOnTheScreen()
    await render(<BunnyThumb outfit="wizard" fur={fur} />)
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
