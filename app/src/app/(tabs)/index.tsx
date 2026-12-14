import { ChristmasScope } from '@/features/christmas'
import { TodayScreen } from '@/features/today/today-screen'

export default function Today() {
  return (
    <ChristmasScope>
      <TodayScreen />
    </ChristmasScope>
  )
}
