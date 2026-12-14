import { Uniwind } from 'uniwind'
import { COLOR_THEMES } from '@shared/index.ts'
import { applyColorTheme, christmas, christmasColors, cssVariables, themeOf, themes } from '../colors'

/** WCAG contrast ratio of two #RRGGBB colours. */
function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const palettes = [...COLOR_THEMES.map((name) => [name, themes[name]] as const), ['weihnachten', christmas] as const]
const keys = Object.keys(themes.erdbeere.light).sort()

test.each(palettes)('%s has every colour in light and dark, with readable text', (_, palette) => {
  for (const colors of [palette.light, palette.dark]) {
    expect(Object.keys(colors).sort()).toEqual(keys)
    expect(contrast(colors.foreground, colors.background)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(colors.mutedForeground, colors.background)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(colors.primaryForeground, colors.primary)).toBeGreaterThanOrEqual(4.5)
  }
})

test('the Christmas look keeps the semantic colours and only deepens the light mint', () => {
  expect(christmasColors.light).toMatchObject({ primary: '#D23C4B', primaryForeground: '#FFFFFF', mint: '#2F9E63', water: '#5AB4F5' })
  expect(christmasColors.dark).toMatchObject({ primary: '#D23C4B', mint: '#6FDCA1' })
})

test('applying a theme swaps the light and dark CSS variables', () => {
  const update = jest.spyOn(Uniwind, 'updateCSSVariables')
  applyColorTheme('salbei')
  expect(update).toHaveBeenCalledWith('light', expect.objectContaining({ '--color-primary': '#9FC9A5', '--color-muted-foreground': '#5D6C60' }))
  expect(update).toHaveBeenCalledWith('dark', expect.objectContaining({ '--color-primary': '#A9D8B0', '--color-secondary-foreground': '#EEF5EE' }))
  update.mockRestore()
})

test('unknown or missing themes fall back to Erdbeere', () => {
  expect(themeOf(undefined)).toBe('erdbeere')
  expect(themeOf('toString')).toBe('erdbeere')
  expect(themeOf('pfirsich')).toBe('pfirsich')
  expect(cssVariables({ mutedForeground: '#000' })).toEqual({ '--color-muted-foreground': '#000' })
})
