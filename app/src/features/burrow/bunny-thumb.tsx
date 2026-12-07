import { useColorScheme } from 'react-native'
import Svg, { G, Path } from 'react-native-svg'
import * as art from '@/components/bunny/shapes'

/**
 * A still, cheap bunny for the outfit grid: the same artwork as <Bunny>, drawn in one SVG without any animation,
 * so a dozen of them cost nothing.
 */
export function BunnyThumb({ outfit, fur, size = 72 }: { outfit: string | null; fur?: string | null; size?: number }) {
  const colors = art.furPalette(fur, useColorScheme() === 'dark' ? 'dark' : 'light')
  const clothes = art.outfit((art.OUTFITS as readonly string[]).includes(outfit ?? '') ? (outfit as art.Outfit) : null)
  const pose = art.earPose.happy
  const ear = (side: 'left' | 'right') => {
    const base = art.EAR_BASE[side]
    const angle = (side === 'left' ? -1 : 1) * pose[side]
    return <Shapes key={side} shapes={art.ear(colors)} transform={`translate(${base.x} ${base.y}) rotate(${angle})`} />
  }

  return (
    <Svg width={size} height={size * (art.VIEW_H / art.VIEW_W)} viewBox={art.VIEW_BOX} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Shapes shapes={clothes.back} />
      <Shapes shapes={art.tail(colors)} />
      {ear('left')}
      {ear('right')}
      <Shapes shapes={art.body(colors)} />
      <Shapes shapes={clothes.neck} />
      <Shapes shapes={art.head(colors)} />
      <Shapes shapes={art.pawsDown(colors)} />
      <Shapes shapes={art.face('happy')} />
      <Shapes shapes={art.eyes('happy')} />
      <Shapes shapes={clothes.front} />
      <Shapes shapes={clothes.sparkles} />
    </Svg>
  )
}

function Shapes({ shapes, transform }: { shapes: art.Shape[]; transform?: string }) {
  return (
    <G transform={transform}>
      {shapes.map((s, i) => (
        <Path
          key={i}
          d={s.d}
          fill={s.fill ?? 'none'}
          opacity={s.opacity}
          stroke={s.width ? (s.stroke ?? art.INK) : undefined}
          strokeWidth={s.width}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </G>
  )
}
