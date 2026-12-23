import { Redirect } from 'expo-router'
import { ChallengesScreen } from '@/features/challenges/challenges-screen'
import { usePlusShown } from '@/features/plus/state'

export default function ChallengesRoute() {
  return usePlusShown() ? <ChallengesScreen /> : <Redirect href="/" />
}
