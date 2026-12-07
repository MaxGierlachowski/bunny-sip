import { useState } from 'react'
import { View } from 'react-native'
import { Backdrop } from '@/components/bunny/Backdrop'
import { Weather } from '@/components/bunny/Weather'

/** The painted scene and the weather behind the bunny, bleeding out to the screen edges. */
export function HeroBackdrop({ scene, weather, paused }: { scene?: string | null; weather?: string | null; paused: boolean }) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  return (
    <View
      pointerEvents="none"
      aria-hidden
      onLayout={(e) => setSize(e.nativeEvent.layout)}
      style={{ position: 'absolute', left: -20, right: -20, top: -4, bottom: -16 }}
    >
      <Backdrop id={scene} />
      {size.width > 0 && <Weather id={weather} width={size.width} height={size.height} paused={paused} />}
    </View>
  )
}
