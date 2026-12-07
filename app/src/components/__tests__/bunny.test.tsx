import { render, screen } from '@testing-library/react-native'
import { Bunny, EPIC_OUTFITS, FURS, MOODS, OUTFITS } from '../bunny/Bunny'
import { BunnyScene } from '../bunny/BunnyScene'
import { Glass } from '../bunny/Glass'
import { bunnyArt, companionArt, outfitArt, sceneArt } from '../bunny/art'
import { furOf } from '../bunny/shapes'
import { COMPANION_IDS, SCENE_IDS } from '@shared/index.ts'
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

test('every outfit, fur, mood, companion and scene has painted art', () => {
  for (const name of OUTFITS) expect(outfitArt[name]).toBeDefined()
  for (const fur of FURS) for (const mood of [...MOODS, 'blink'] as const) expect(bunnyArt[fur][mood]).toBeDefined()
  for (const id of COMPANION_IDS) expect(companionArt[id]).toBeDefined()
  for (const id of SCENE_IDS) expect(sceneArt[id]).toBeDefined()
  expect(EPIC_OUTFITS.every((name) => (OUTFITS as readonly string[]).includes(name))).toBe(true)
})

test('unknown furs fall back to snow', () => {
  expect(furOf('cocoa')).toBe('cocoa')
  expect(furOf('nope')).toBe('snow')
  expect(furOf(null)).toBe('snow')
  expect(furOf('toString')).toBe('snow')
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
