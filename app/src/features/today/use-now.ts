import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

/** Current time, refreshed every minute and when the app returns to the foreground (pace, mood, day change). */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const timer = setInterval(tick, intervalMs)
    const sub = AppState.addEventListener('change', (state) => state === 'active' && tick())
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [intervalMs])
  return now
}
