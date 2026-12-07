/** Volume units. Everything is stored in ml, oz (US fluid ounces) is display only. */
import type { Lang, Units } from './types.ts'

export const ML_PER_OZ = 29.5735

export function mlToOz(ml: number): number {
  return ml / ML_PER_OZ
}

/** Whole ml for an amount in oz. */
export function ozToMl(oz: number): number {
  return Math.round(oz * ML_PER_OZ)
}

/** Number shown to the user: whole ml or whole oz. */
export function toDisplay(ml: number, units: Units): number {
  return Math.round(units === 'oz' ? mlToOz(ml) : ml)
}

/** Whole ml for a number the user entered in their unit. */
export function fromDisplay(value: number, units: Units): number {
  return units === 'oz' ? ozToMl(value) : Math.round(value)
}

/** "250 ml", "1.5 l" (from 1000 ml, one decimal, ",": German) or "8 oz". */
export function formatVolume(ml: number, units: Units, lang: Lang = 'en'): string {
  if (units === 'oz') return `${toDisplay(ml, 'oz')} oz`
  const rounded = Math.round(ml)
  if (Math.abs(rounded) < 1000) return `${rounded} ml`
  const litres = String(Math.round(rounded / 100) / 10)
  return `${lang === 'de' ? litres.replace('.', ',') : litres} l`
}

/** Stepper step in the user's unit: 50 ml or 1 oz. */
export function volumeStep(units: Units): number {
  return units === 'oz' ? 1 : 50
}

/** Rounds ml to the nearest step of the unit (50 ml or whole oz), result in ml. */
export function snapVolume(ml: number, units: Units): number {
  const step = volumeStep(units)
  return fromDisplay(Math.round(toUnit(ml, units) / step) * step, units)
}

/** Moves one step up (dir 1) or down (dir -1) onto the step grid, never below 0. 330 ml up is 350, down is 300. */
export function stepVolume(ml: number, units: Units, dir: 1 | -1): number {
  const step = volumeStep(units)
  const value = toUnit(ml, units)
  const next = dir > 0 ? Math.floor(value / step) * step + step : Math.ceil(value / step) * step - step
  return fromDisplay(Math.max(0, next), units)
}

/** Value in the unit; whole numbers that were rounded to ml (8 oz = 237 ml) snap back so they sit on the grid. */
function toUnit(ml: number, units: Units): number {
  const value = units === 'oz' ? mlToOz(ml) : ml
  const whole = Math.round(value)
  return Math.abs(value - whole) < 0.02 ? whole : value
}
