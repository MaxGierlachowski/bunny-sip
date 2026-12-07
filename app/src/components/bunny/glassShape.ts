/** Geometry of the tumbler glass, shared by the Skia drawing and the drop animation. */

export type GlassCanvasProps = {
  width: number
  height: number
  /** 0..1 water level (values above 1 draw a full glass). */
  progress: number
  /** Liquid colours, surface and depth. */
  top: string
  bottom: string
  outline: string
  glassFill: string
  /** Colour of the glass reflections. */
  shine: string
  /** Changes when a drop lands: the surface splashes. */
  splashKey?: number
  /** Stop the waves and bubbles while the glass is off screen. */
  paused?: boolean
  /** Wait this long (ms) before the level moves, so a falling drop lands first. */
  levelDelay?: number
}

/** Height / width of the glass. */
export const GLASS_ASPECT = 1.22
/** Share of the inner height the water fills at 100 %. */
export const FILL_SHARE = 0.93

const n = (v: number) => Math.round(v * 10) / 10

export function glassGeometry(width: number, height: number) {
  const stroke = Math.max(2.5, width * 0.022)
  const shape = (inset: number) => {
    const top = stroke / 2 + height * 0.02 + inset
    const bottom = height - stroke / 2 - 1 - inset
    const topL = stroke / 2 + 1 + inset
    const topR = width - stroke / 2 - 1 - inset
    const taper = width * 0.085
    const sideL = (y: number) => topL + (taper * (y - top)) / (bottom - top)
    const sideR = (y: number) => topR - (taper * (y - top)) / (bottom - top)
    const rt = Math.max(stroke * 1.2, 4)
    const rb = width * 0.17 - inset * 0.5
    const yb = bottom - rb
    const d =
      `M${n(topL)} ${n(top + rt)}Q${n(topL)} ${n(top)} ${n(topL + rt)} ${n(top)}L${n(topR - rt)} ${n(top)}Q${n(topR)} ${n(top)} ${n(topR)} ${n(top + rt)}` +
      `L${n(sideR(yb))} ${n(yb)}C${n(sideR(yb) - rb * 0.05)} ${n(bottom - rb * 0.25)} ${n(sideR(yb) - rb * 0.45)} ${n(bottom)} ${n(sideR(yb) - rb)} ${n(bottom)}` +
      `L${n(sideL(yb) + rb)} ${n(bottom)}C${n(sideL(yb) + rb * 0.45)} ${n(bottom)} ${n(sideL(yb) + rb * 0.05)} ${n(bottom - rb * 0.25)} ${n(sideL(yb))} ${n(yb)}Z`
    return { d, top, bottom, topL, topR, sideL, sideR }
  }

  const outer = shape(0)
  const inner = shape(stroke / 2 + width * 0.028)
  const h1 = outer.top + height * 0.14
  const h2 = outer.bottom - height * 0.36
  const hx = (y: number) => outer.sideL(y) + width * 0.1
  const tick = (share: number) => {
    const y = inner.bottom - share * (inner.bottom - inner.top) * FILL_SHARE
    return `M${n(outer.sideR(y) - width * 0.15)} ${n(y)}L${n(outer.sideR(y) - width * 0.07)} ${n(y)}`
  }
  const dotY = h2 + height * 0.075

  return {
    stroke,
    outer: outer.d,
    inner: inner.d,
    left: inner.topL,
    right: inner.topR,
    innerTop: inner.top,
    innerBottom: inner.bottom,
    highlight: `M${n(hx(h1))} ${n(h1)}L${n(hx(h2))} ${n(h2)}`,
    highlightDot: `M${n(hx(dotY) - width * 0.02)} ${n(dotY)}a${n(width * 0.02)} ${n(width * 0.02)} 0 1 0 ${n(width * 0.04)} 0a${n(width * 0.02)} ${n(width * 0.02)} 0 1 0 ${n(-width * 0.04)} 0Z`,
    ticks: [0.25, 0.5, 0.75].map(tick).join(''),
  }
}

/** Y of the resting water surface for a progress value. */
export function surfaceY(width: number, height: number, progress: number) {
  const g = glassGeometry(width, height)
  return g.innerBottom - Math.min(Math.max(progress, 0), 1) * (g.innerBottom - g.innerTop) * FILL_SHARE
}

/** Mixes two #RRGGBB colours (t = 0 gives a, 1 gives b). */
export function mix(a: string, b: string, t: number) {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  const out = [0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t))
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}
