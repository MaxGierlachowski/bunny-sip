import Svg, { Circle, Path } from 'react-native-svg'
import { INK } from './shapes'

/** A gold bunny coin: rim, face and a little water drop. Decorative. */
export function Coin({ size = 20, dim = false }: { size?: number; dim?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" opacity={dim ? 0.45 : 1} aria-hidden>
      <Circle cx={12} cy={12} r={10.6} fill="#F5A524" stroke={INK} strokeWidth={1.6} />
      <Circle cx={12} cy={12} r={7.6} fill="#FFD166" />
      <Path d="M12 6.6C12 6.6 8.9 10.6 8.9 12.8C8.9 14.6 10.3 15.9 12 15.9C13.7 15.9 15.1 14.6 15.1 12.8C15.1 10.6 12 6.6 12 6.6Z" fill="#F5A524" />
      <Path d="M7.2 8.4C7.9 7.3 8.9 6.5 10.1 6.1" stroke="#FFFFFF" strokeWidth={1.4} strokeLinecap="round" opacity={0.8} />
    </Svg>
  )
}
