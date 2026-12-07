import { Canvas, Circle, Group, LinearGradient, Path, Skia, type SkPath } from '@shopify/react-native-skia'
import { useEffect } from 'react'
import {
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { spring } from '@/theme/motion'
import { FILL_SHARE, glassGeometry, type GlassCanvasProps } from './glassShape'

const BUBBLES = [
  { x: 0.28, speed: 0.11, offset: 0.1, r: 0.014 },
  { x: 0.55, speed: 0.08, offset: 0.55, r: 0.01 },
  { x: 0.72, speed: 0.13, offset: 0.3, r: 0.017 },
  { x: 0.4, speed: 0.095, offset: 0.8, r: 0.009 },
  { x: 0.63, speed: 0.12, offset: 0.05, r: 0.012 },
]

/**
 * Skia drawing of the glass: tinted body, two layered sine waves clipped to the glass, a gradient,
 * rising bubbles, a soft outline and highlights. Waves move on the UI thread (frame callback);
 * with Reduce Motion the surface is flat and still. Web loads this file lazily (SkiaGlass.web.tsx).
 */
export default function GlassCanvas({ width, height, progress, top, bottom, outline, glassFill, shine, splashKey, paused = false, levelDelay = 0 }: GlassCanvasProps) {
  const reduceMotion = useReducedMotion()
  const g = glassGeometry(width, height)
  const glassPath = Skia.Path.MakeFromSVGString(g.outer)!
  const clipPath = Skia.Path.MakeFromSVGString(g.inner)!

  const target = Math.min(Math.max(progress, 0), 1)
  const level = useSharedValue(target)
  const time = useSharedValue(0)
  const splash = useSharedValue(0)

  useEffect(() => {
    level.set(reduceMotion ? target : withDelay(levelDelay, withSpring(target, { ...spring, overshootClamping: false })))
  }, [level, target, reduceMotion, levelDelay])

  useEffect(() => {
    if (splashKey === undefined || reduceMotion) return
    splash.set(withDelay(levelDelay, withSequence(withTiming(1, { duration: 120 }), withTiming(0, { duration: 1100 }))))
  }, [splash, splashKey, reduceMotion, levelDelay])

  const frames = useFrameCallback((info) => {
    time.set(info.timeSinceFirstFrame / 1000)
  }, false)
  // The waves cost a frame callback, so they only run while someone can see them.
  useEffect(() => {
    frames.setActive(!reduceMotion && !paused)
  }, [frames, reduceMotion, paused])

  const { left, right, innerTop, innerBottom } = g
  const fillHeight = (innerBottom - innerTop) * FILL_SHARE

  const surfaceY = useDerivedValue(() => innerBottom - Math.min(level.get(), 1) * fillHeight)
  const amplitude = useDerivedValue(() => {
    const l = level.get()
    const calm = Math.min(1, l * 10) * Math.min(1, (1.02 - l) * 12)
    return reduceMotion ? 0 : height * (0.012 + 0.03 * splash.get()) * Math.max(calm, 0.25 * splash.get())
  })

  const wave = (phase: number, freq: number, speed: number, lift: number, closed: boolean): SkPath => {
    'worklet'
    const path = Skia.PathBuilder.Make()
    const y0 = surfaceY.get() - lift
    const a = amplitude.get()
    const t = time.get()
    const steps = 24
    for (let i = 0; i <= steps; i++) {
      const x = left + ((right - left) * i) / steps
      const y = y0 + a * Math.sin(((x - left) / (right - left)) * Math.PI * 2 * freq + t * speed + phase)
      if (i === 0) path.moveTo(x, y)
      else path.lineTo(x, y)
    }
    if (closed) {
      path.lineTo(right, innerBottom + 4)
      path.lineTo(left, innerBottom + 4)
      path.close()
    }
    return path.build()
  }

  const backWave = useDerivedValue(() => wave(2.1, 1.3, 1.7, height * 0.012, true))
  const frontWave = useDerivedValue(() => wave(0, 1.1, 2.4, 0, true))
  const surfaceLine = useDerivedValue(() => wave(0, 1.1, 2.4, 0, false))
  const gradientStart = useDerivedValue(() => ({ x: 0, y: surfaceY.get() }))
  const empty = target <= 0

  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      <Path path={glassPath} color={glassFill} />
      {!empty && (
        <Group clip={clipPath}>
          <Path path={backWave} color={top} opacity={0.45} />
          <Path path={frontWave}>
            <LinearGradient start={gradientStart} end={{ x: 0, y: innerBottom }} colors={[top, bottom]} />
          </Path>
          <Path path={surfaceLine} style="stroke" strokeWidth={Math.max(2, width * 0.014)} strokeCap="round" color="rgba(255,255,255,0.55)" />
          {BUBBLES.map((b, i) => (
            <Bubble key={i} {...b} width={width} left={left} right={right} innerBottom={innerBottom} surfaceY={surfaceY} time={time} hidden={reduceMotion} />
          ))}
        </Group>
      )}
      <Path path={g.highlight} style="stroke" strokeWidth={width * 0.04} strokeCap="round" color={shine} />
      <Path path={g.highlightDot} color={shine} />
      <Path path={g.ticks} style="stroke" strokeWidth={Math.max(1.5, width * 0.012)} strokeCap="round" color={outline} opacity={0.35} />
      <Path path={glassPath} style="stroke" strokeWidth={g.stroke} strokeJoin="round" color={outline} />
    </Canvas>
  )
}

type BubbleProps = (typeof BUBBLES)[number] & {
  width: number
  left: number
  right: number
  innerBottom: number
  surfaceY: { get: () => number }
  time: { get: () => number }
  hidden: boolean
}

function Bubble({ x, speed, offset, r, width, left, right, innerBottom, surfaceY, time, hidden }: BubbleProps) {
  const progress = useDerivedValue(() => (time.get() * speed + offset) % 1)
  const cy = useDerivedValue(() => innerBottom - 6 - progress.get() * (innerBottom - 6 - surfaceY.get()))
  const cx = useDerivedValue(() => left + (right - left) * x + Math.sin(progress.get() * 9 + offset * 10) * width * 0.012)
  const opacity = useDerivedValue(() => {
    const depth = innerBottom - surfaceY.get()
    return hidden || depth < width * 0.12 ? 0 : 0.55 * Math.min(1, (1 - progress.get()) * 4)
  })
  return <Circle cx={cx} cy={cy} r={width * r} color="#FFFFFF" opacity={opacity} />
}
