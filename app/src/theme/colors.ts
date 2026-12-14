import { createContext, useContext, useLayoutEffect } from 'react'
import { useColorScheme } from 'react-native'
import { Uniwind } from 'uniwind'
import type { ColorTheme } from '@shared/index.ts'
import { useApp } from '@/store'

/**
 * Colour tokens for code that cannot use classNames (SVG, Skia, native props), and the colour themes.
 * A theme changes only the `Themed` colours; the semantic ones (water, carrot, mint, ...) stay fixed.
 * src/global.css holds the Erdbeere values as the defaults; the others are swapped in at runtime (applyColorTheme).
 */
type Scheme = 'light' | 'dark'
type ThemedName = 'background' | 'foreground' | 'card' | 'muted' | 'mutedForeground' | 'primary' | 'primaryForeground' | 'secondary' | 'secondaryForeground' | 'border' | 'input' | 'ring'
type Themed = Record<ThemedName, string>
type Palette = Record<Scheme, Themed>

const semantic = {
  light: {
    water: '#5AB4F5', waterDeep: '#2E86DE', carrot: '#FF9F43', mint: '#5CC98F', destructive: '#C2334F', ink: '#3B2F3A', berry: '#D23C4B', pine: '#2F7D55', snow: '#FFFFFF',
    plus: '#C93A74', plusSoft: '#FF8FB1', plusGround: '#FFEAF3', legendary: '#A85D12', legendarySoft: '#FFB347', legendaryGround: '#FFF2DB',
    epic: '#9B6BFF', epicGround: '#F1E6FF', coinLight: '#FFD166',
  },
  dark: {
    water: '#6EC1FF', waterDeep: '#3F95E8', carrot: '#FFB066', mint: '#6FDCA1', destructive: '#FF7A8A', ink: '#3B2F3A', berry: '#D23C4B', pine: '#4FAE7D', snow: '#EEF3FB',
    plus: '#FF8FC0', plusSoft: '#FF9DBB', plusGround: '#3A2234', legendary: '#FFC061', legendarySoft: '#FFB347', legendaryGround: '#3B2C16',
    epic: '#9B6BFF', epicGround: '#2E2442', coinLight: '#FFD166',
  },
}

/** Light and dark of every colour theme (Doop tokens, guideline section Farbthemen). */
export const themes: Record<ColorTheme, Palette> = {
  erdbeere: {
    light: { background: '#FFF8F1', foreground: '#3B2F3A', card: '#FFFFFF', muted: '#F8EDE6', mutedForeground: '#75646F', primary: '#FF8FB1', primaryForeground: '#3B2F3A', secondary: '#FFE4EC', secondaryForeground: '#3B2F3A', border: '#F1E4DA', input: '#EADBD0', ring: '#FF8FB1' },
    dark: { background: '#17141F', foreground: '#F6EEF2', card: '#221E2C', muted: '#2C2638', mutedForeground: '#A89BA6', primary: '#FF9DBB', primaryForeground: '#3B2F3A', secondary: '#3A2A3C', secondaryForeground: '#F6EEF2', border: '#332C3F', input: '#3D3549', ring: '#FF9DBB' },
  },
  lavendel: {
    light: { background: '#F8F5FF', foreground: '#322C40', card: '#FFFFFF', muted: '#EFE9FB', mutedForeground: '#6B6280', primary: '#B9A3F5', primaryForeground: '#2F2A3F', secondary: '#ECE4FF', secondaryForeground: '#322C40', border: '#E9E2F6', input: '#DDD3EF', ring: '#B9A3F5' },
    dark: { background: '#16141F', foreground: '#F1EEFA', card: '#201D2C', muted: '#2A2638', mutedForeground: '#A39CB6', primary: '#C3B0FF', primaryForeground: '#2A2440', secondary: '#2E2842', secondaryForeground: '#F1EEFA', border: '#312C40', input: '#3B354B', ring: '#C3B0FF' },
  },
  salbei: {
    light: { background: '#F5F8F2', foreground: '#2C3A2F', card: '#FFFFFF', muted: '#E9F0E4', mutedForeground: '#5D6C60', primary: '#9FC9A5', primaryForeground: '#263328', secondary: '#E2F0E1', secondaryForeground: '#2C3A2F', border: '#E0E9DA', input: '#D3DFCC', ring: '#9FC9A5' },
    dark: { background: '#121814', foreground: '#EEF5EE', card: '#1B231D', muted: '#243027', mutedForeground: '#98AA9C', primary: '#A9D8B0', primaryForeground: '#1F2B21', secondary: '#24352A', secondaryForeground: '#EEF5EE', border: '#2A362D', input: '#344137', ring: '#A9D8B0' },
  },
  pfirsich: {
    light: { background: '#FFF7F0', foreground: '#3D2F2A', card: '#FFFFFF', muted: '#FBEBDF', mutedForeground: '#7A6457', primary: '#FFB38A', primaryForeground: '#3D2C24', secondary: '#FFE6D6', secondaryForeground: '#3D2F2A', border: '#F5E2D3', input: '#EED4C2', ring: '#FFB38A' },
    dark: { background: '#1A1512', foreground: '#F8EFE9', card: '#251E1A', muted: '#30271F', mutedForeground: '#B0A094', primary: '#FFBF9B', primaryForeground: '#3D2C24', secondary: '#3D2B22', secondaryForeground: '#F8EFE9', border: '#382D25', input: '#43362C', ring: '#FFBF9B' },
  },
}

/** The Christmas look on Heute and Hasenbau: berry primary over warm snow; dark is Erdbeere dark with the berry. */
export const christmas: Palette = {
  light: { ...themes.erdbeere.light, background: '#FDF7F2', primary: '#D23C4B', primaryForeground: '#FFFFFF', secondary: '#FDE3E4', ring: '#D23C4B' },
  dark: { ...themes.erdbeere.dark, background: '#1A1418', primary: '#D23C4B', primaryForeground: '#FFFFFF', secondary: '#3F2329', ring: '#E8606C' },
}
/** The Christmas mint is a deeper pine green next to the berry. */
const christmasSemantic: Record<Scheme, Partial<typeof semantic.light>> = { light: { mint: '#2F9E63' }, dark: {} }

export type ThemeColors = Themed & (typeof semantic)['light']
export type ColorName = keyof ThemeColors

/** `mutedForeground` -> `--color-muted-foreground`, for uniwind. */
export const cssVariables = (colors: Partial<Record<string, string>>) =>
  Object.fromEntries(Object.entries(colors).map(([key, value]) => [`--color-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, value as string]))

/** Swaps the light and dark CSS variables to a colour theme; system light or dark keeps deciding which one shows. */
export function applyColorTheme(theme: ColorTheme) {
  for (const scheme of ['light', 'dark'] as const) Uniwind.updateCSSVariables(scheme, cssVariables(themes[theme][scheme]))
}

/** Keeps the CSS variables on the synced colour theme (RootLayout). */
export function useColorThemeVariables() {
  const theme = themeOf(useApp((s) => s.settings.colorTheme))
  useLayoutEffect(() => applyColorTheme(theme), [theme])
}

export const themeOf = (value: string | null | undefined): ColorTheme => (value && Object.hasOwn(themes, value) ? (value as ColorTheme) : 'erdbeere')

/** True inside a screen area in the Christmas look (features/christmas ChristmasScope). */
export const ChristmasContext = createContext(false)

const resolve = (palette: Palette, extra: Record<Scheme, object> = { light: {}, dark: {} }) => ({
  light: { ...semantic.light, ...palette.light, ...extra.light } as ThemeColors,
  dark: { ...semantic.dark, ...palette.dark, ...extra.dark } as ThemeColors,
})
// Resolved once, so every hook call returns the same objects.
const resolved = Object.fromEntries(Object.entries(themes).map(([name, palette]) => [name, resolve(palette)])) as Record<ColorTheme, Record<Scheme, ThemeColors>>
/** Light and dark colours of a colour theme, for code outside React (the home screen widgets). */
export const themeColors = (theme: ColorTheme) => resolved[theme]
/** Colours of the Christmas look for useThemeColors inside ChristmasScope. */
export const christmasColors = resolve(christmas, christmasSemantic)
/** The same as scoped CSS variables. */
export const christmasVariables = {
  light: cssVariables({ ...christmas.light, ...christmasSemantic.light }),
  dark: cssVariables({ ...christmas.dark, ...christmasSemantic.dark }),
}

/** Colours of the current colour theme and system appearance, or of the Christmas look inside its scope. */
export function useThemeColors(): ThemeColors {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light'
  const theme = themeOf(useApp((s) => s.settings.colorTheme))
  return (useContext(ChristmasContext) ? christmasColors : resolved[theme])[scheme]
}
