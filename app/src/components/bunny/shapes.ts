/**
 * The bunny's catalogue (moods, outfits, furs) and the few vector bits drawn around the painted art
 * (sparkles, z's, the sweat drop). The paintings themselves live in art.ts.
 */

export const INK = '#3B2F3A'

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
  'santa-hat',
  'antlers',
  'star-crown',
  'dragon',
  'rainbow-wings',
  'moon-cape',
] as const
export type Outfit = (typeof OUTFITS)[number]

/** Outfits unlocked by a weekly goal; they bring their own twinkling sparkles. */
export const EPIC_OUTFITS = ['unicorn', 'wizard', 'astronaut', 'wings'] as const satisfies readonly Outfit[]
/** Bunny Sip Plus outfits, a rarity above epic. */
export const LEGENDARY_OUTFITS = ['star-crown', 'dragon', 'rainbow-wings', 'moon-cape'] as const satisfies readonly Outfit[]
/** Seasonal outfits for the Christmas event. */
export const CHRISTMAS_OUTFITS = ['santa-hat', 'antlers'] as const satisfies readonly Outfit[]

/** Drink buddies: an animal shown instead of the bunny. */
export const BUDDIES = ['cat', 'llama', 'shiba'] as const
export type Buddy = (typeof BUDDIES)[number]

/** Emote poses the bunny can strike for a moment. */
export const EMOTES = ['wink', 'love', 'wave'] as const
export type Emote = (typeof EMOTES)[number]

export const FURS = ['snow', 'caramel', 'cloud', 'cocoa'] as const
export type Fur = (typeof FURS)[number]

export const isOutfit = (value: string | null | undefined): value is Outfit => !!value && (OUTFITS as readonly string[]).includes(value)
export const isBuddy = (value: string | null | undefined): value is Buddy => !!value && (BUDDIES as readonly string[]).includes(value)
export const isEmote = (value: string | null | undefined): value is Emote => !!value && (EMOTES as readonly string[]).includes(value)
export const furOf = (value: string | null | undefined): Fur => ((FURS as readonly string[]).includes(value ?? '') ? (value as Fur) : 'snow')

export function ellipse(cx: number, cy: number, rx: number, ry = rx) {
  return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`
}

/** Four pointed sparkle. */
export function sparkle(cx: number, cy: number, size: number) {
  const s = size
  return `M${cx} ${cy - s}Q${cx + s * 0.18} ${cy - s * 0.18} ${cx + s} ${cy}Q${cx + s * 0.18} ${cy + s * 0.18} ${cx} ${cy + s}Q${cx - s * 0.18} ${cy + s * 0.18} ${cx - s} ${cy}Q${cx - s * 0.18} ${cy - s * 0.18} ${cx} ${cy - s}Z`
}

export type Shape = { d: string; fill?: string; stroke?: string; width?: number; opacity?: number }

/** A floating extra in art canvas pixels (see ART_CANVAS): its shapes and the point it animates around. */
export type Extra = { shapes: Shape[]; x: number; y: number }

/** Floating bits around the head per mood: z's when sleepy, a sweat drop when thirsty, sparkles when celebrating. */
export function moodExtras(mood: Mood): Extra[] {
  if (mood === 'sleepy') {
    const z = (x: number, y: number, s: number): Extra => ({ x, y, shapes: [{ d: `M${x - s / 2} ${y - s / 2}h${s}l${-s} ${s}h${s}`, stroke: '#A393F5', width: s / 4 }] })
    return [z(1010, 470, 44), z(1090, 360, 56), z(1170, 230, 68)]
  }
  if (mood === 'thirsty') {
    // A small sweat drop on the right temple.
    const drop = 'M885 592C885 592 853 634 853 654C853 672 867 684 885 684C903 684 917 672 917 654C917 634 885 592 885 592Z'
    return [{ x: 885, y: 640, shapes: [{ d: drop, fill: '#9AD8FF', stroke: INK, width: 7 }, { d: ellipse(874, 653, 6, 11), fill: '#FFFFFF' }] }]
  }
  if (mood === 'celebrating') return EXTRA_SPARKLES.map(([x, y, s, fill]) => ({ x, y, shapes: [{ d: sparkle(x, y, s), fill }] }))
  return []
}

const EXTRA_SPARKLES: [number, number, number, string][] = [
  [170, 330, 52, '#FFC94D'],
  [1110, 300, 42, '#FF8FB1'],
  [110, 1010, 36, '#6EC1FF'],
  [1170, 1050, 46, '#FFC94D'],
]

/** Golden glints around epic outfits. */
export const EPIC_SPARKLES: Shape[] = [
  { d: sparkle(250, 470, 34), fill: '#FFE08A' },
  { d: sparkle(1040, 640, 28), fill: '#FFE08A' },
  { d: sparkle(205, 860, 24), fill: '#FFFFFF' },
  { d: sparkle(1085, 930, 30), fill: '#FFE08A' },
]
