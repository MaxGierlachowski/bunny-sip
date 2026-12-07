import { Redirect } from 'expo-router'
import type { ReactNode } from 'react'
import { useApp } from '@/store'

/** Shows the app only after onboarding; first launches land on /onboarding. */
export function OnboardingGate({ children }: { children: ReactNode }) {
  const onboarded = useApp((s) => s.onboarded)
  return onboarded ? children : <Redirect href="/onboarding" />
}
