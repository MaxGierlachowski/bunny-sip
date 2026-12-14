import { useColorScheme } from 'react-native'

/**
 * Colour tokens for code that cannot use classNames (SVG, Skia, native props).
 * Same values as src/global.css; change both together.
 */
export const palette = {
  light: {
    background: '#FFF8F1',
    foreground: '#3B2F3A',
    card: '#FFFFFF',
    muted: '#F8EDE6',
    mutedForeground: '#75646F',
    primary: '#FF8FB1',
    primaryForeground: '#3B2F3A',
    secondary: '#FFE4EC',
    water: '#5AB4F5',
    waterDeep: '#2E86DE',
    carrot: '#FF9F43',
    mint: '#5CC98F',
    destructive: '#C2334F',
    border: '#F1E4DA',
    input: '#EADBD0',
    plus: '#C93A74',
    plusSoft: '#FF8FB1',
    plusGround: '#FFEAF3',
    legendary: '#A85D12',
    legendarySoft: '#FFB347',
    legendaryGround: '#FFF2DB',
    epic: '#9B6BFF',
    epicGround: '#F1E6FF',
    coinLight: '#FFD166',
  },
  dark: {
    background: '#17141F',
    foreground: '#F6EEF2',
    card: '#221E2C',
    muted: '#2C2638',
    mutedForeground: '#A89BA6',
    primary: '#FF9DBB',
    primaryForeground: '#3B2F3A',
    secondary: '#3A2A3C',
    water: '#6EC1FF',
    waterDeep: '#3F95E8',
    carrot: '#FFB066',
    mint: '#6FDCA1',
    destructive: '#FF7A8A',
    border: '#332C3F',
    input: '#3D3549',
    plus: '#FF8FC0',
    plusSoft: '#FF9DBB',
    plusGround: '#3A2234',
    legendary: '#FFC061',
    legendarySoft: '#FFB347',
    legendaryGround: '#3B2C16',
    epic: '#9B6BFF',
    epicGround: '#2E2442',
    coinLight: '#FFD166',
  },
} as const

export type ThemeColors = { [K in keyof (typeof palette)['light']]: string }
export type ColorName = keyof ThemeColors

/** Colours of the current system appearance. */
export function useThemeColors(): ThemeColors {
  return palette[useColorScheme() === 'dark' ? 'dark' : 'light']
}
