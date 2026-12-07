import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web'
import { View } from 'react-native'
import type { GlassCanvasProps } from './glassShape'

/**
 * Web: CanvasKit (WebAssembly) has to load before any Skia module runs, so the drawing is code split and
 * imported after LoadSkiaWeb. canvaskit.wasm is copied to public/ by `npm run setup-skia-web` (postinstall).
 */
export function SkiaGlass(props: GlassCanvasProps) {
  return (
    <WithSkiaWeb
      opts={{ locateFile: (file: string) => `/${file}` }}
      getComponent={() => import('./GlassCanvas')}
      fallback={<View style={{ width: props.width, height: props.height }} />}
      componentProps={props}
    />
  )
}
