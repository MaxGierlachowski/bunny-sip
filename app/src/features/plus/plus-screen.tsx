import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Paywall } from './paywall'
import { PlusSheet } from './plus-sheet'
import type { PlusPlacement } from './state'

const close = () => (router.canGoBack() ? router.back() : router.replace('/'))

/** Route /plus: the Plus sheet for a tapped item (?item=), else the full paywall. "All plans" opens the paywall's plans. */
export function PlusScreen() {
  const { placement = 'settings', item } = useLocalSearchParams<{ placement?: PlusPlacement; item?: string }>()
  const [plans, setPlans] = useState(!item)
  if (!plans) return <PlusSheet placement={placement} item={item} onClose={close} onAllPlans={() => setPlans(true)} />
  return <Paywall placement={placement} step={item ? 2 : 1} onClose={close} />
}
