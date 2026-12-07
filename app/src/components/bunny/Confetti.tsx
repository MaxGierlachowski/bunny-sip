import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { INK } from './shapes'

type Props = {
  /** Change this number to fire one burst. */
  trigger: number
  /** Pieces per burst. Default 28. */
  count?: number
}

type Piece = { kind: 'carrot' | 'heart'; x: number; vx: number; vy: number; spin: number; size: number; color: string }

const DURATION = 1400
const HEARTS = ['#FF8FB1', '#FFB5C8', '#FF6F9C']

/**
 * A short burst of carrots and hearts (1.4 s) over its parent; put it last in a relative container.
 * Decorative and untouchable. Renders nothing with Reduce Motion.
 */
export function Confetti({ trigger, count = 28 }: Props) {
  const reduceMotion = useReducedMotion()
  const [pieces, setPieces] = useState<Piece[]>([])
  const [size, setSize] = useState({ width: 0, height: 0 })
  const progress = useSharedValue(0)
  const first = useRef(trigger)

  useEffect(() => {
    if (trigger === first.current || reduceMotion) return
    setPieces(Array.from({ length: count }, (_, i) => makePiece(i)))
    progress.set(0)
    progress.set(withTiming(1, { duration: DURATION, easing: Easing.linear }))
    const timer = setTimeout(() => setPieces([]), DURATION + 50)
    return () => clearTimeout(timer)
  }, [trigger, count, reduceMotion, progress])

  if (reduceMotion) return null
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setSize(e.nativeEvent.layout)}
    >
      {size.width > 0 && pieces.map((piece, i) => <ConfettiPiece key={i} piece={piece} progress={progress} width={size.width} height={size.height} />)}
    </View>
  )
}

function makePiece(i: number): Piece {
  const side = i % 2 === 0 ? -1 : 1
  return {
    kind: i % 3 === 0 ? 'heart' : 'carrot',
    x: 0.5 + side * Math.random() * 0.12,
    vx: side * (0.2 + Math.random() * 0.7),
    vy: -(1 + Math.random() * 0.8),
    spin: (Math.random() - 0.5) * 720,
    size: 16 + Math.random() * 10,
    color: HEARTS[i % HEARTS.length],
  }
}

function ConfettiPiece({ piece, progress, width, height }: { piece: Piece; progress: SharedValue<number>; width: number; height: number }) {
  const style = useAnimatedStyle(() => {
    const t = progress.get()
    // Thrown up from 60 % height, then pulled down by gravity.
    const x = (piece.x + piece.vx * t * 0.6) * width
    const y = (0.6 + piece.vy * t + 1.9 * t * t) * height
    return {
      opacity: t < 0.75 ? 1 : (1 - t) * 4,
      transform: [{ translateX: x - piece.size / 2 }, { translateY: y }, { rotate: `${piece.spin * t}deg` }],
    }
  })
  return (
    <Animated.View testID="confetti-piece" style={[styles.piece, { width: piece.size, height: piece.size }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 24 24">
        {piece.kind === 'heart' ? (
          <Path d="M12 21C12 21 3 15.2 3 9.2C3 6.3 5.2 4 8 4C9.8 4 11.2 5 12 6.4C12.8 5 14.2 4 16 4C18.8 4 21 6.3 21 9.2C21 15.2 12 21 12 21Z" fill={piece.color} stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
        ) : (
          <>
            <Path d="M12 7C12 7 9 3.5 10 2M12 7C12 7 12.5 2.5 14.5 2M12 7C12 7 15.5 4.5 17 5" stroke="#5CC98F" strokeWidth={2} strokeLinecap="round" fill="none" />
            <Path d="M8.2 8.6C10.2 6.4 14 6.6 15.6 8.8C16.4 10 16 11.6 15 13.3L11.2 21.2C10.8 22 9.7 22 9.4 21.2L7.3 12.4C7 11 7.3 9.6 8.2 8.6Z" fill="#FF9F43" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
            <Path d="M9.3 11.5H11.3M10 15H11.6" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
          </>
        )}
      </Svg>
    </Animated.View>
  )
}

const styles = StyleSheet.create({ piece: { position: 'absolute', left: 0, top: 0 } })
