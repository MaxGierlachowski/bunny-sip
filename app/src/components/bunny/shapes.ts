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

export const OUTFITS = ['scarf', 'bow', 'sunhat', 'headphones', 'flower', 'glasses', 'crown', 'cape', 'bandana', 'beret'] as const
export type Outfit = (typeof OUTFITS)[number]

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

/** Outfit layers: `back` is drawn behind the body, `neck` between body and head, `front` above the face. */
export function outfit(name: Outfit | null | undefined): { back: Shape[]; neck: Shape[]; front: Shape[] } {
  const none = { back: [], neck: [], front: [] }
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
    default:
      return none
  }
}

/** Soft ground shadow under the feet. */
export const SHADOW = ellipse(100, 211, 64, 8)
