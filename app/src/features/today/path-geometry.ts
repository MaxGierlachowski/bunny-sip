/**
 * Layout of the weekly path map: a trail that winds down in two gentle S curves. Distances along the path map
 * linearly to height, so a station at `at` daily goals sits at y(at). Pure math, also usable in worklets.
 */
import { PATH_DAYS } from '@shared/index.ts'

// Room above the start for the bunny (about 90 dp tall with its ears), below the header.
export const PATH_TOP = 104
export const PATH_LENGTH = 900
export const PATH_BOTTOM = 230
export const PATH_HEIGHT = PATH_TOP + PATH_LENGTH + PATH_BOTTOM

export type PathPoint = { x: number; y: number }

/** Point on the trail at share `f` (0 start, 1 chest) for a map `width` wide. */
export function pointAt(f: number, width: number): PathPoint {
  'worklet'
  return { x: width / 2 + width * 0.22 * Math.sin(4 * Math.PI * f), y: PATH_TOP + f * PATH_LENGTH }
}

/** Point of a station `at` daily goals from the start. */
export const stationPoint = (at: number, width: number) => pointAt(at / PATH_DAYS, width)

/** The trail as an SVG path, sampled every few points, plus its length. */
export function trail(width: number, steps = 120): { d: string; length: number } {
  let d = ''
  let length = 0
  let prev: PathPoint | null = null
  for (let i = 0; i <= steps; i++) {
    const p = pointAt(i / steps, width)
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
