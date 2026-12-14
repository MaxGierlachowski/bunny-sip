/**
 * Layout of the weekly path map: a trail that winds down in two gentle S curves. Distances along the path map
 * linearly to height, so a station at `at` daily goals sits at y(at). Pure math, also usable in worklets.
 */
import { PATH_DAYS } from '@shared/index.ts'

// Room above the start for the bunny (about 90 dp tall with its ears), below the header.
export const PATH_TOP = 104
export const PATH_LENGTH = 900
// Room below the chest for its caption; the bonus path follows right after it.
export const PATH_BOTTOM = 96
export const PATH_HEIGHT = PATH_TOP + PATH_LENGTH + PATH_BOTTOM

export type PathPoint = { x: number; y: number }

/** Point on the trail at share `f` (0 start, 1 chest) for a map `width` wide. */
export function pointAt(f: number, width: number): PathPoint {
  'worklet'
  return { x: width / 2 + width * 0.22 * Math.sin(4 * Math.PI * f), y: PATH_TOP + f * PATH_LENGTH }
}

/** Point of a station `at` daily goals from the start. */
export const stationPoint = (at: number, width: number) => pointAt(at / PATH_DAYS, width)

/** The trail as an SVG path, sampled every few points, plus its length. `at` picks the trail, `upTo` cuts it short. */
export function trail(width: number, steps = 120, at: (f: number, width: number) => PathPoint = pointAt, upTo = 1): { d: string; length: number } {
  let d = ''
  let length = 0
  let prev: PathPoint | null = null
  for (let i = 0; i <= steps; i++) {
    const p = at((i / steps) * upTo, width)
    d += `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    if (prev) length += Math.hypot(p.x - prev.x, p.y - prev.y)
    prev = p
  }
  return { d, length }
}

/** Length of the trail from the start to share `f`, for the dashed progress stroke. */
export function lengthAt(f: number, width: number, steps = 120): number {
  'worklet'
  let length = 0
  const end = Math.max(0, Math.min(1, f)) * steps
  for (let i = 1; i <= Math.ceil(end); i++) {
    const a = pointAt((i - 1) / steps, width)
    const b = pointAt(Math.min(i, end) / steps, width)
    length += Math.hypot(b.x - a.x, b.y - a.y)
  }
  return length
}

/** Side of the map away from the trail at share `f`: where a sign or a flower fits. */
export function freeSide(f: number): 'left' | 'right' {
  'worklet'
  return Math.sin(4 * Math.PI * f) > 0 ? 'left' : 'right'
}

// The Plus bonus section below the chest: an S curve that swings back right before the mystery box at its end.
export const BONUS_TOP = 32
export const BONUS_LENGTH = 400
export const BONUS_HEIGHT = BONUS_TOP + BONUS_LENGTH + 110

// 1.35 waves, damped to the middle at the box.
const bonusSwing = (f: number) => Math.sin(2 * Math.PI * 1.35 * f) * (1 - f ** 6)

/** Point on the bonus trail at share `f` (0 start, 1 the box). */
export function bonusPointAt(f: number, width: number): PathPoint {
  return { x: width / 2 + width * 0.22 * bonusSwing(f), y: BONUS_TOP + f * BONUS_LENGTH }
}

/** Side of the bonus map away from the trail at share `f`. */
export const bonusFreeSide = (f: number): 'left' | 'right' => (bonusSwing(f) > 0 ? 'left' : 'right')
