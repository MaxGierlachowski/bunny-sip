/**
 * The bunny artwork as plain data: every layer is a list of SVG paths in the viewBox below
 * (x 0..200, y -12..220; the ear tips reach above 0).
 * Bunny.tsx renders these with react-native-svg and animates whole layers. The app icon script reads
 * the same data, so icon and mascot always match. No React or React Native imports here.
 */

export const VIEW_W = 200
export const VIEW_Y = -12
export const VIEW_H = 232
export const VIEW_BOX = `0 ${VIEW_Y} ${VIEW_W} ${VIEW_H}`

export type Shape = {
  d: string
  fill?: string
  /** Stroke colour; ink by default when `width` is set. */
  stroke?: string
  width?: number
  opacity?: number
}

export type Mood = 'sleepy' | 'thirsty' | 'happy' | 'celebrating'
export const MOODS: Mood[] = ['sleepy', 'thirsty', 'happy', 'celebrating']

export const OUTFITS = [
  'scarf',
  'bow',
  'sunhat',
  'headphones',
  'flower',
  'glasses',
  'crown',
  'cape',
  'bandana',
  'beret',
  'party-hat',
  'sunglasses',
  'rain-hat',
  'flower-crown',
  'snorkel',
  'unicorn',
  'wizard',
  'astronaut',
  'wings',
] as const
export type Outfit = (typeof OUTFITS)[number]

/** Outfits unlocked by a weekly goal; they bring their own twinkling sparkles. */
export const EPIC_OUTFITS = ['unicorn', 'wizard', 'astronaut', 'wings'] as const satisfies readonly Outfit[]

export type BunnyColors = { fur: string; belly: string; shade: string }

export const INK = '#3B2F3A'
export const PINK = '#FFB5C8'
const NOSE = '#FF8FAB'
const MOUTH = '#7A3D52'
const LINE = 3.2
const FINE = 2.6

export const furColors: Record<'light' | 'dark', BunnyColors> = {
  light: { fur: '#FFFFFF', belly: '#FFF3EA', shade: '#F3E6E1' },
  // Softer white in dark mode so the bunny does not glow.
  dark: { fur: '#F2EAE6', belly: '#FBEFE6', shade: '#DDD0CC' },
}

export const FURS = ['snow', 'caramel', 'cloud', 'cocoa'] as const
export type Fur = (typeof FURS)[number]

const furs: Record<Exclude<Fur, 'snow'>, Record<'light' | 'dark', BunnyColors>> = {
  caramel: {
    light: { fur: '#F3CB9C', belly: '#FFF1DF', shade: '#E2AF7E' },
    dark: { fur: '#E6BC8E', belly: '#F8E7D3', shade: '#CF9D6E' },
  },
  cloud: {
    light: { fur: '#E4E2EC', belly: '#F8F6FB', shade: '#CDCAD8' },
    dark: { fur: '#D6D3E0', belly: '#EEEBF3', shade: '#BDB9CA' },
  },
  cocoa: {
    light: { fur: '#AD7F64', belly: '#EDD6C0', shade: '#93664E' },
    dark: { fur: '#A3765C', belly: '#E5CCB5', shade: '#8A5E47' },
  },
}

/** Fur colours for a fur id; snow (white) for 'snow' and unknown ids. */
export function furPalette(fur: string | null | undefined, scheme: 'light' | 'dark'): BunnyColors {
  return fur && Object.hasOwn(furs, fur) ? furs[fur as keyof typeof furs][scheme] : furColors[scheme]
}

const r = (n: number) => Math.round(n * 100) / 100

export function ellipse(cx: number, cy: number, rx: number, ry = rx) {
  return `M${r(cx - rx)} ${cy}a${rx} ${ry} 0 1 0 ${r(2 * rx)} 0a${rx} ${ry} 0 1 0 ${r(-2 * rx)} 0Z`
}

/** Four pointed sparkle. */
export function sparkle(cx: number, cy: number, size: number) {
  const s = size
  return `M${cx} ${cy - s}Q${cx + s * 0.18} ${cy - s * 0.18} ${cx + s} ${cy}Q${cx + s * 0.18} ${cy + s * 0.18} ${cx} ${cy + s}Q${cx - s * 0.18} ${cy + s * 0.18} ${cx - s} ${cy}Q${cx - s * 0.18} ${cy - s * 0.18} ${cx} ${cy - s}Z`
}

/** Fluffy cloud outline: `bumps` arcs around a circle. */
function fluff(cx: number, cy: number, radius: number, bumps: number) {
  const points = Array.from({ length: bumps }, (_, i) => {
    const a = (i / bumps) * Math.PI * 2 - Math.PI / 2
    return [r(cx + radius * Math.cos(a)), r(cy + radius * Math.sin(a))]
  })
  const bump = r(radius * Math.sin(Math.PI / bumps) * 1.15)
  return `M${points[0].join(' ')}` + points.map((_, i) => `A${bump} ${bump} 0 0 1 ${points[(i + 1) % bumps].join(' ')}`).join('') + 'Z'
}

type Point = [number, number]
const lerp = (a: Point, b: Point, t: number): Point => [r(a[0] + (b[0] - a[0]) * t), r(a[1] + (b[1] - a[1]) * t)]

/** Moves every "x y" pair of an absolute path through `f`. Only for M, L, C, Q and Z paths (no arcs, no H/V). */
function mapPath(d: string, f: (x: number, y: number) => Point) {
  return d.replace(/(-?\d*\.?\d+) (-?\d*\.?\d+)/g, (_, x: string, y: string) => f(+x, +y).map(r).join(' '))
}

/** Rotation by `deg` around (cx, cy), for tilted hats. */
function turn(cx: number, cy: number, deg: number) {
  const a = (deg * Math.PI) / 180
  return (x: number, y: number): Point => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]
}

/** Left-right mirror across the middle of the bunny. */
const mirror = (d: string) => mapPath(d, (x, y) => [VIEW_W - x, y])

/** Five pointed star. */
function star(cx: number, cy: number, size: number) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2
    const radius = i % 2 ? size * 0.48 : size
    return `${r(cx + radius * Math.cos(a))} ${r(cy + radius * Math.sin(a))}`
  })
  return `M${points.join('L')}Z`
}

/** Crescent moon opening to the right. */
function crescent(cx: number, cy: number, size: number) {
  return `M${cx} ${cy - size}A${size} ${size} 0 0 0 ${cx} ${cy + size}A${r(size * 0.6)} ${size} 0 0 1 ${cx} ${cy - size}Z`
}

/** Bands across a cone from `apex` to its base corners; `slant` lifts the right end of each band for a spiral look. */
function bands(apex: Point, left: Point, right: Point, stops: number[][], slant = 0) {
  const at = (side: Point, t: number) => lerp(apex, side, Math.min(Math.max(t, 0), 1)).join(' ')
  return stops.map(([a, b]) => `M${at(left, a)}L${at(right, a - slant)}L${at(right, b - slant)}L${at(left, b)}Z`)
}

const outlined = (d: string, fill: string, width = LINE): Shape => ({ d, fill, width })
const line = (d: string, width = FINE, stroke = INK): Shape => ({ d, width, stroke })

// Ears are drawn upright around their base (0, 0); Bunny.tsx places them at EAR_BASE and tilts them by earPose.
export const EAR_BASE = { left: { x: 74, y: 66 }, right: { x: 126, y: 66 } }

export function ear(c: BunnyColors): Shape[] {
  return [
    outlined('M-17 8C-24 -26 -20 -68 0 -74C20 -68 24 -26 17 8Z', c.fur),
    { d: 'M-8.5 4C-12.5 -22 -10.5 -56 0 -61C10.5 -56 12.5 -22 8.5 4Z', fill: PINK },
  ]
}

export function tail(c: BunnyColors): Shape[] {
  return [outlined(fluff(161, 190, 13, 8), c.fur)]
}

export function body(c: BunnyColors): Shape[] {
  return [
    outlined('M100 120C139 120 159 156 157 184C155 204 133 212 100 212C67 212 45 204 43 184C41 156 61 120 100 120Z', c.fur),
    { d: ellipse(100, 183, 31, 24), fill: c.belly },
    { d: ellipse(100, 151, 46, 11), fill: c.shade, opacity: 0.8 },
    // Feet with pink pads.
    outlined(ellipse(70, 206, 21, 11), c.fur),
    outlined(ellipse(130, 206, 21, 11), c.fur),
    { d: ellipse(70, 207, 8, 4.5), fill: PINK },
    { d: ellipse(130, 207, 8, 4.5), fill: PINK },
  ]
}

/** Front paws tucked under the chin; drawn in front of the head. */
export function pawsDown(c: BunnyColors): Shape[] {
  const paw = (x: number) => [
    outlined(ellipse(x, 154, 11, 9), c.fur, 2.8),
    line(`M${x - 3.5} 160v-3.2M${x + 3.5} 160v-3.2`, 2.2),
  ]
  return [...paw(84), ...paw(116)]
}

/** Arms raised beside the head (celebrating); drawn behind the body. */
export function pawsUp(c: BunnyColors): Shape[] {
  const arm = (d: string) => [line(d, 24), { d, width: 17.6, stroke: c.fur }]
  return [
    ...arm('M66 150L22 96'),
    ...arm('M134 150L178 96'),
    { d: ellipse(22, 96, 4.5, 3.5), fill: PINK },
    { d: ellipse(178, 96, 4.5, 3.5), fill: PINK },
  ]
}

export function head(c: BunnyColors): Shape[] {
  return [outlined('M100 46C143 46 167 73 167 107C167 137 139 153 100 153C61 153 33 137 33 107C33 73 57 46 100 46Z', c.fur)]
}

export const EYE_Y = 108
const EYES_X = [74, 126]

function openEyes(sparkly: boolean): Shape[] {
  return EYES_X.flatMap((x) => [
    { d: ellipse(x, EYE_Y, 8.2, 9.6), fill: INK },
    { d: ellipse(x + 2.8, EYE_Y - 3.6, sparkly ? 3.6 : 3.1), fill: '#FFFFFF' },
    { d: ellipse(x - 2.7, EYE_Y + 3.4, sparkly ? 1.7 : 1.3), fill: '#FFFFFF' },
  ])
}

/** Eyes per mood. Blinking squashes this layer vertically around EYE_Y. */
export function eyes(mood: Mood): Shape[] {
  if (mood === 'sleepy') return EYES_X.map((x) => line(`M${x - 8} ${EYE_Y}C${x - 5} ${EYE_Y + 5} ${x + 5} ${EYE_Y + 5} ${x + 8} ${EYE_Y}`, 3))
  if (mood === 'celebrating')
    return EYES_X.map((x) => line(`M${x - 8} ${EYE_Y + 3}C${x - 5} ${EYE_Y - 5} ${x + 5} ${EYE_Y - 5} ${x + 8} ${EYE_Y + 3}`, 3.2))
  return openEyes(mood === 'happy')
}

const NOSE_PATH = 'M95 117C95 114.6 105 114.6 105 117C105 119.4 101.8 121.6 100 121.6C98.2 121.6 95 119.4 95 117Z'
const SMILE = 'M100 121.6V124M92.5 123.8C94 128 99 128 100 124C101 128 106 128 107.5 123.8'

/** Cheeks, nose and mouth per mood. */
export function face(mood: Mood): Shape[] {
  const blush = mood === 'sleepy' ? 0.5 : 0.85
  const cheeks: Shape[] = [
    { d: ellipse(57, 126, 11, 6.5), fill: PINK, opacity: blush },
    { d: ellipse(143, 126, 11, 6.5), fill: PINK, opacity: blush },
  ]
  const nose = outlined(NOSE_PATH, NOSE, 2)
  if (mood === 'sleepy') return [...cheeks, nose, line('M100 121.6V123.5M95 124C97 126.5 103 126.5 105 124')]
  if (mood === 'thirsty')
    return [...cheeks, outlined('M95.5 124.5C95.5 133.5 104.5 133.5 104.5 124.5Z', NOSE, 2.2), line('M100 128.5V125'), nose, line(SMILE)]
  const open =
    mood === 'celebrating'
      ? 'M89.5 123C90.5 136.5 109.5 136.5 110.5 123C104 125.5 96 125.5 89.5 123Z'
      : 'M92 123.2C93 132 107 132 108 123.2C103 125 97 125 92 123.2Z'
  const tongueY = mood === 'celebrating' ? 131 : 128.3
  return [
    ...cheeks,
    outlined(open, MOUTH, 2.4),
    { d: ellipse(100, tongueY, mood === 'celebrating' ? 5.5 : 4, mood === 'celebrating' ? 3 : 2), fill: NOSE },
    nose,
  ]
}

/** Floating bits around the bunny per mood (z's, sweat drop, sparkles). Each entry is animated on its own. */
export function moodExtras(mood: Mood): Shape[][] {
  if (mood === 'sleepy') {
    const z = (x: number, y: number, s: number) => line(`M${x} ${y}h${s}l${-s} ${s}h${s}`, 2.6, '#A393F5')
    return [[z(110, 36, 8)], [z(124, 20, 10)], [z(140, 3, 12)]]
  }
  if (mood === 'thirsty') return [[outlined('M156 62C156 62 147 74 147 80C147 85 151 88 156 88C161 88 165 85 165 80C165 74 156 62 156 62Z', '#9AD8FF', 2.2), { d: ellipse(152.5, 79, 1.8, 3), fill: '#FFFFFF' }]]
  if (mood === 'celebrating')
    return [
      [{ d: sparkle(28, 46, 10), fill: '#FFC94D' }],
      [{ d: sparkle(176, 40, 8), fill: '#FF8FB1' }],
      [{ d: sparkle(14, 150, 7), fill: '#6EC1FF' }],
      [{ d: sparkle(186, 152, 9), fill: '#FFC94D' }],
    ]
  return []
}

/** Ear tilt outwards from upright, in degrees, per mood: perky when happy, floppy when sleepy. */
export const earPose: Record<Mood, { left: number; right: number }> = {
  sleepy: { left: 50, right: 54 },
  thirsty: { left: 26, right: 40 },
  happy: { left: 13, right: 13 },
  celebrating: { left: 8, right: 8 },
}

const GOLD = '#FFCB4D'
const LILAC = '#9D8DF1'

export type OutfitLayers = { back: Shape[]; neck: Shape[]; front: Shape[]; sparkles: Shape[] }

/**
 * Outfit layers: `back` is drawn behind the body, `neck` between body and head, `front` above the face.
 * `sparkles` (epic outfits only) go on top of everything; Bunny.tsx lets them twinkle.
 */
export function outfit(name: Outfit | null | undefined): OutfitLayers {
  const none = { back: [], neck: [], front: [], sparkles: [] }
  switch (name) {
    case 'scarf':
      return {
        ...none,
        neck: [
          outlined('M50 138C76 160 124 160 150 138L154 152C126 178 74 178 46 152Z', '#FF7F8E'),
          line('M60 152C84 166 116 166 140 152', 3, '#FFE1E5'),
          outlined('M116 160L136 155L140 192L121 195Z', '#FF7F8E'),
          line('M123 170L137 167M124 180L138 177', 3, '#FFE1E5'),
        ],
      }
    case 'bow':
      return {
        ...none,
        front: [
          outlined('M134 58C120 42 108 50 111 60C114 70 126 68 134 58Z', '#FF6F9C', FINE),
          outlined('M134 58C148 42 160 50 157 60C154 70 142 68 134 58Z', '#FF6F9C', FINE),
          outlined(ellipse(134, 58, 5.5), '#FF8FB1', FINE),
        ],
      }
    case 'sunhat':
      return {
        ...none,
        front: [
          outlined(ellipse(100, 62, 66, 14), '#F7D58B'),
          outlined('M70 64C68 26 132 26 130 64C116 69 84 69 70 64Z', '#F9DE9E'),
          outlined('M70.5 53C90 59 110 59 129.5 53L130 62C110 68 90 68 70 62Z', '#FF8FB1', 2.4),
          outlined(ellipse(118, 58, 5), '#FFFFFF', 2),
        ],
      }
    case 'headphones':
      return {
        ...none,
        front: [
          line('M40 106C36 34 164 34 160 106', 11),
          { d: 'M40 106C36 34 164 34 160 106', width: 5.4, stroke: LILAC },
          outlined('M26 98C26 90 32 86 38 86H44C47 86 49 88 49 91V123C49 126 47 128 44 128H38C32 128 26 124 26 116Z', LILAC),
          outlined('M174 98C174 90 168 86 162 86H156C153 86 151 88 151 91V123C151 126 153 128 156 128H162C168 128 174 124 174 116Z', LILAC),
          { d: ellipse(37, 107, 4, 9), fill: '#FFFFFF', opacity: 0.5 },
          { d: ellipse(163, 107, 4, 9), fill: '#FFFFFF', opacity: 0.5 },
        ],
      }
    case 'flower':
      return {
        ...none,
        front: [
          ...[0, 72, 144, 216, 288].map((a) => {
            const rad = ((a - 90) * Math.PI) / 180
            return outlined(ellipse(r(64 + 8 * Math.cos(rad)), r(60 + 8 * Math.sin(rad)), 6.5), '#FFC2D4', 2.2)
          }),
          outlined(ellipse(64, 60, 5.5), '#FFCB4D', 2.2),
        ],
      }
    case 'glasses':
      return {
        ...none,
        front: [
          outlined(ellipse(74, 108, 15.5), 'rgba(190,230,255,0.25)', 3),
          outlined(ellipse(126, 108, 15.5), 'rgba(190,230,255,0.25)', 3),
          line('M89.5 105C95 100 105 100 110.5 105', 3),
          line('M58.5 104L42 98M141.5 104L158 98', 3),
        ],
      }
    case 'crown':
      return {
        ...none,
        front: [
          outlined('M78 56L75 28L89 41L100 22L111 41L125 28L122 56C108 60 92 60 78 56Z', GOLD),
          outlined(ellipse(100, 48, 3.8), '#FF6F9C', 2),
          { d: ellipse(87, 50, 2.6), fill: '#6EC1FF' },
          { d: ellipse(113, 50, 2.6), fill: '#5CC98F' },
        ],
      }
    case 'cape':
      return {
        back: [outlined('M62 132C40 162 28 192 30 206C64 214 136 214 170 206C172 192 160 162 138 132Z', LILAC)],
        neck: [
          outlined('M64 142C80 156 120 156 136 142L140 152C122 170 78 170 60 152Z', '#B9ADF7', 2.6),
          outlined(ellipse(100, 161, 5.5), GOLD, 2.4),
        ],
        front: [],
        sparkles: [],
      }
    case 'bandana':
      return {
        ...none,
        neck: [
          outlined('M52 140C78 156 122 156 148 140L145 152C132 166 114 184 100 190C86 184 68 166 55 152Z', '#5AB4F5'),
          { d: ellipse(86, 162, 2.6), fill: '#FFFFFF' },
          { d: ellipse(114, 162, 2.6), fill: '#FFFFFF' },
          { d: ellipse(100, 176, 2.6), fill: '#FFFFFF' },
        ],
      }
    case 'beret':
      return {
        ...none,
        front: [
          outlined('M64 60C60 40 90 28 116 32C140 36 150 50 140 60C118 67 84 67 64 60Z', '#C94F7C'),
          line('M67 58C88 64 116 64 138 58', 2.6, '#FFD1E0'),
          line('M104 31C103 26 107 23 110 26', 3),
        ],
      }
    case 'party-hat':
      return { ...none, front: partyHat() }
    case 'sunglasses':
      return { ...none, front: sunglasses() }
    case 'rain-hat':
      return { ...none, front: rainHat() }
    case 'flower-crown':
      return { ...none, front: flowerCrown() }
    case 'snorkel':
      return { ...none, front: snorkel() }
    case 'unicorn':
      return unicorn(none)
    case 'wizard':
      return wizard(none)
    case 'astronaut':
      return astronaut(none)
    case 'wings':
      return wings(none)
    default:
      return none
  }
}

function partyHat(): Shape[] {
  const tilt = turn(104, 52, 14)
  const [apex, left, right]: Point[] = [tilt(104, 6), tilt(86, 52), tilt(122, 52)]
  const cone = mapPath('M104 6L86 52Q104 58 122 52Z', tilt)
  return [
    outlined(cone, '#FF8FB1'),
    ...bands(apex, left, right, [[0.3, 0.44], [0.58, 0.72], [0.86, 0.97]]).map((d) => ({ d, fill: '#FFE08A' })),
    line(cone, LINE),
    outlined(fluff(apex[0], apex[1], 6, 7), '#7FD3F7', FINE),
  ]
}

function sunglasses(): Shape[] {
  return [
    line('M58 104L42 98M142 104L158 98', 3),
    line('M90 104C95 99 105 99 110 104', 3),
    ...EYES_X.flatMap((x) => [
      outlined(ellipse(x, EYE_Y, 17), '#FF8FB1'),
      outlined(ellipse(x, EYE_Y, 12.5), '#4B3D63', 2),
      line(`M${x - 7.5} ${EYE_Y - 1}C${x - 7} ${EYE_Y - 5} ${x - 4.5} ${EYE_Y - 7.5} ${x - 1} ${EYE_Y - 8}`, 2.6, '#FFFFFF'),
      { d: ellipse(x + 5.5, EYE_Y + 5.5, 1.7), fill: '#FFFFFF', opacity: 0.8 },
    ]),
  ]
}

function rainHat(): Shape[] {
  return [
    outlined('M24 102C18 72 56 54 100 54C144 54 182 72 176 102C166 94 154 84 138 79C126 75 114 74 100 74C86 74 74 75 62 79C46 84 34 94 24 102Z', '#FFE27A'),
    line('M31 92C40 76 66 63 100 63C134 63 160 76 169 92', 2, '#E2AE2E'),
    outlined('M66 68C60 34 80 24 100 24C120 24 140 34 134 68C116 74 84 74 66 68Z', '#FFD54D'),
    line('M68 59C88 64 112 64 132 59', 2, '#E2AE2E'),
    outlined('M100 32C100 32 92.5 42 92.5 46.5C92.5 50.5 95.8 53 100 53C104.2 53 107.5 50.5 107.5 46.5C107.5 42 100 32 100 32Z', '#7FD3F7', 2),
    { d: ellipse(97.3, 46.5, 1.4, 2.3), fill: '#FFFFFF' },
  ]
}

function flowerCrown(): Shape[] {
  const at = (deg: number, out = 0): Point => {
    const a = (deg * Math.PI) / 180
    return [r(100 + (56 + out) * Math.cos(a)), r(88 + (40 + out) * Math.sin(a))]
  }
  const leaf = (deg: number, side: number): Shape => {
    const [x, y] = at(deg)
    const point = turn(0, 0, deg + 90 + side * 55)
    return outlined(mapPath('M0 0Q6 -6 14 0Q6 6 0 0Z', (px, py) => {
      const [qx, qy] = point(px, py)
      return [x + qx, y + qy]
    }), '#8ED6A5', 1.8)
  }
  const flower = (deg: number, i: number): Shape[] => {
    const [x, y] = at(deg)
    const petals = ['#FFB5C8', '#FFE08A', '#CDBDFF', '#FFC9A8'][i % 4]
    return [
      ...[0, 72, 144, 216, 288].map((p) => {
        const a = ((p + deg) * Math.PI) / 180
        return outlined(ellipse(r(x + 4.8 * Math.cos(a)), r(y + 4.8 * Math.sin(a)), 4.3), petals, 1.8)
      }),
      outlined(ellipse(x, y, 2.8), i % 4 === 1 ? '#FFFFFF' : '#FFCB4D', 1.6),
    ]
  }
  const [start, end] = [at(192), at(348)]
  const vine = `M${start.join(' ')}A56 40 0 0 1 ${end.join(' ')}`
  const flowers = Array.from({ length: 6 }, (_, i) => 202 + (i * 136) / 5)
  return [
    line(vine, 6),
    line(vine, 2.8, '#7CCB98'),
    ...flowers.slice(1).map((deg, i) => leaf(deg - 68 / 5, i % 2 ? 1 : -1)),
    ...flowers.flatMap(flower),
  ]
}

function snorkel(): Shape[] {
  const tube = 'M162 40L162 118C162 136 144 140 120 132'
  return [
    line('M49 98L35 94M151 98L165 94', 9),
    line('M49 98L35 94M151 98L165 94', 5.4, '#4FC3C9'),
    outlined(
      'M48 100C48 89 58 85 70 85L130 85C142 85 152 89 152 100L152 112C152 121 145 125 135 125L119 125C110 125 109 113 100 113C91 113 90 125 81 125L65 125C55 125 48 121 48 112Z',
      '#4FC3C9',
    ),
    outlined(
      'M55 101C55 94 61 91 71 91L129 91C139 91 145 94 145 101L145 111C145 117 141 119 133 119L120 119C113 119 111 107 100 107C89 107 87 119 80 119L67 119C59 119 55 117 55 111Z',
      'rgba(205,240,255,0.4)',
      2,
    ),
    line('M62 108C61 101 64 97 70 96M138 96C132 96 129 99 128 103', 2.6, '#FFFFFF'),
    line(tube, 10),
    { d: tube, width: 6.4, stroke: '#FF9D6E' },
    outlined('M155 42C155 32 169 32 169 42L169 46L155 46Z', '#FFD54D', FINE),
    outlined(ellipse(118, 131, 5.5, 4.5), '#4FC3C9', 2.2),
  ]
}

const SPARKLE_GOLD = '#FFC94D'

function unicorn(none: OutfitLayers): OutfitLayers {
  const [apex, left, right]: Point[] = [[100, -2], [86, 60], [114, 60]]
  const horn = 'M100 -2L86 60Q100 66 114 60Z'
  const rainbow = ['#FFB5C8', '#FFD3A3', '#FFF0A0', '#B8EFD0', '#AED8FF', '#D2C0FF']
  const stops = rainbow.map((_, i) => [0.16 + i * 0.15, 0.31 + i * 0.15])
  return {
    ...none,
    front: [
      outlined(horn, '#FFF6FB'),
      ...bands(apex, left, right, stops, 0.12).map((d, i) => ({ d, fill: rainbow[i] })),
      line(horn, LINE),
      line('M93 48L97.5 16', 2.4, '#FFFFFF'),
    ],
    sparkles: [
      outlined(star(122, 14, 7), '#FFD54D', 2),
      { d: sparkle(76, 24, 6), fill: '#FF8FB1' },
      { d: sparkle(130, 40, 4), fill: '#9AD8FF' },
      { d: sparkle(84, 6, 3.5), fill: SPARKLE_GOLD },
    ],
  }
}

function wizard(none: OutfitLayers): OutfitLayers {
  const tilt = turn(100, 56, -10)
  const brim = mapPath('M48 58C48 45 152 45 152 58C152 69 48 69 48 58Z', tilt)
  const hat = mapPath('M70 56C78 30 96 4 126 -8C114 10 118 34 130 56Q100 63 70 56Z', tilt)
  const band = mapPath('M72 49Q100 56 128 49L130 56Q100 63 70 56Z', tilt)
  const [moonX, moonY] = tilt(98, 28).map(r)
  const [starX, starY] = tilt(114, 40).map(r)
  const [dotX, dotY] = tilt(86, 42).map(r)
  return {
    ...none,
    front: [
      outlined(brim, '#3E4199'),
      outlined(hat, '#4D52B8'),
      outlined(band, GOLD, FINE),
      { d: crescent(moonX, moonY, 7.5), fill: '#FFE08A' },
      { d: star(starX, starY, 4.5), fill: '#FFE08A' },
      { d: ellipse(dotX, dotY, 1.8), fill: '#FFE08A' },
    ],
    sparkles: [
      { d: sparkle(48, 30, 6.5), fill: SPARKLE_GOLD },
      { d: sparkle(154, 26, 5), fill: '#B9ADF7' },
      { d: sparkle(140, 2, 3.5), fill: SPARKLE_GOLD },
    ],
  }
}

function astronaut(none: OutfitLayers): OutfitLayers {
  const dome = 'M46 146A73.6 73.6 0 1 1 154 146'
  return {
    ...none,
    neck: [
      outlined('M44 136C72 160 128 160 156 136L160 152C130 180 70 180 40 152Z', '#E6EAF5'),
      line('M52 150C80 168 120 168 148 150', 3, '#AFC0E8'),
      outlined(ellipse(100, 167, 4.5), '#FF8FB1', 2),
    ],
    front: [
      { d: `${dome}Q100 160 46 146Z`, fill: '#CDEBFF', opacity: 0.16 },
      line(dome, 6.4),
      { d: dome, width: 2.6, stroke: '#DDF3FF' },
      { d: 'M52 76C60 56 78 42 98 37', width: 5, stroke: '#FFFFFF', opacity: 0.85 },
      { d: ellipse(46, 92, 3), fill: '#FFFFFF', opacity: 0.85 },
    ],
    sparkles: [
      outlined(star(184, 112, 6.5), '#FFD54D', 2),
      { d: sparkle(14, 92, 5.5), fill: '#9AD8FF' },
      { d: sparkle(186, 76, 3.5), fill: '#FF8FB1' },
    ],
  }
}

function wings(none: OutfitLayers): OutfitLayers {
  const upper = 'M92 140C70 98 34 58 12 68C-4 76 0 122 26 140C44 152 72 154 92 148Z'
  const lower = 'M92 150C70 144 26 142 12 160C0 178 22 194 44 186C66 178 84 164 94 156Z'
  const glowUpper = 'M84 140C66 110 38 78 22 84C12 90 14 122 34 134C50 142 68 145 84 140Z'
  const glowLower = 'M84 154C66 152 34 152 24 164C16 174 30 184 44 178C62 172 76 162 84 154Z'
  const shine = 'M16 84C10 96 12 110 18 120'
  const side = (f: (d: string) => string): Shape[] => [
    outlined(f(upper), '#D9CCFF'),
    { d: f(glowUpper), fill: '#FFDDF0', opacity: 0.9 },
    outlined(f(lower), '#BDE7FF'),
    { d: f(glowLower), fill: '#E3FFF4', opacity: 0.9 },
    { d: f(shine), width: 3, stroke: '#FFFFFF', opacity: 0.9 },
  ]
  return {
    ...none,
    back: [...side((d) => d), ...side(mirror)],
    sparkles: [
      { d: sparkle(8, 52, 5.5), fill: SPARKLE_GOLD },
      { d: sparkle(192, 100, 5), fill: '#FF8FB1' },
      { d: sparkle(42, 82, 3.5), fill: '#9AD8FF' },
      { d: sparkle(184, 196, 4), fill: SPARKLE_GOLD },
    ],
  }
}

/** Soft ground shadow under the feet. */
export const SHADOW = ellipse(100, 211, 64, 8)
