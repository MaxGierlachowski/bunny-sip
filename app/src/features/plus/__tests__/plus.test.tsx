import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { ReactNode } from 'react'
import { Linking } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { PlusSection } from '@/features/settings/PlusSection'
import { useAuth } from '@/lib/auth'
import { useApp } from '@/store'
import { ApiError } from '@/lib/api'
import { toast } from '@/lib/toast'
import { router } from 'expo-router'
import { BoxScreen } from '../box-screen'
import { Paywall } from '../paywall'
import { startPurchases } from '../service'
import { ShopScreen } from '../shop-screen'
import { isPlusActive, openPlus, usePlusStore } from '../state'
import { openBox } from '../store-api'
import { WeeklyUpsell } from '../upsell-card'

let mockAvailable = true
let mockRegion = 'DE'
jest.mock('@/lib/purchases', () => ({ ...jest.requireActual('@/lib/purchases.web'), available: () => mockAvailable }))
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en', languageTag: 'en-US', regionCode: mockRegion }] }))
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => undefined }))
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: () => true }, useLocalSearchParams: () => ({}) }))
jest.mock('../store-api', () => ({ ...jest.requireActual('../store-api'), openBox: jest.fn() }))
jest.mock('../state', () => ({ ...jest.requireActual('../state'), openPlus: jest.fn() }))
jest.mock('@/lib/toast', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn(), dismiss: jest.fn() }) }))

const NO_PLUS = { active: false, until: null, plan: null, trial: false }
const initial = useApp.getState()
beforeEach(() => {
  jest.clearAllMocks()
  mockAvailable = true
  mockRegion = 'DE'
  usePlusStore.setState({ device: NO_PLUS, upsell: null })
  useApp.setState({ ...initial, store: null })
  useAuth.setState({ token: null, email: null })
})

const withInsets = (ui: ReactNode) =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>{ui}</SafeAreaProvider>,
  )

/** Font size from the text-[Npx] class (uniwind keeps classNames in Jest). */
const fontSize = (text: string) => Number(/text-\[([\d.]+)px\]/.exec(screen.getByText(text).props.className)?.[1] ?? 0)

async function toPlans(onClose = jest.fn()) {
  await withInsets(<Paywall placement="settings" onClose={onClose} />)
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }))
  await screen.findByRole('radio', { name: /^Yearly/ })
  return onClose
}

test('paywall step 1 shows the benefits and closes from the first frame', async () => {
  const onClose = jest.fn()
  await withInsets(<Paywall placement="onboarding" onClose={onClose} />)
  expect(screen.getByText('1 of 2')).toBeOnTheScreen()
  expect(screen.getByText('Legendary outfits')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalledTimes(1)
  await fireEvent.press(screen.getByRole('button', { name: 'Not now' }))
  expect(onClose).toHaveBeenCalledTimes(2)
})

test('paywall step 2: both plans, yearly preselected, billed price biggest, timeline and legal links', async () => {
  await toPlans()
  const yearly = screen.getByRole('radio', { name: /^Yearly/ })
  const monthly = screen.getByRole('radio', { name: /^Monthly/ })
  expect(yearly).toBeChecked()
  expect(monthly).not.toBeChecked()

  // The billed price is the biggest price on the plan; the monthly equivalent is small print.
  expect(screen.getByText('29,99 € / year')).toBeOnTheScreen()
  expect(fontSize('29,99 € / year')).toBeGreaterThan(fontSize('7 days free, equals 2,50 € / month'))
  expect(screen.getByRole('button', { name: /^Start free week, then 29,99 € a year/ })).toBeOnTheScreen()

  expect(screen.getByText('Today')).toBeOnTheScreen()
  expect(screen.getByText(/^Day 5 · /)).toBeOnTheScreen()
  expect(screen.getByText(/^Day 7 · /)).toBeOnTheScreen()
  expect(screen.getByText(/Renews automatically until you cancel/)).toBeOnTheScreen()

  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
  expect(screen.getByRole('link', { name: 'Restore' })).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('link', { name: 'Terms' }))
  await fireEvent.press(screen.getByRole('link', { name: 'Privacy' }))
  expect(open.mock.calls.map(([url]) => url)).toEqual([expect.stringContaining('stdeula'), expect.stringContaining('privacy.html')])

  await fireEvent.press(monthly)
  expect(monthly).toBeChecked()
  expect(screen.getByRole('button', { name: /^Start Plus, then 4,99 € a month/ })).toBeOnTheScreen()
})

test('a fake yearly purchase turns Plus on and closes the paywall', async () => {
  const stop = startPurchases()
  const onClose = await toPlans()
  expect(isPlusActive()).toBe(false)
  await fireEvent.press(screen.getByRole('button', { name: /^Start free week/ }))
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(usePlusStore.getState().device).toMatchObject({ active: true, plan: 'yearly', trial: true })
  expect(isPlusActive()).toBe(true)
  stop()
})

test('the GitHub build without a key shows the Play note instead of a buy button', async () => {
  mockAvailable = false
  await withInsets(<Paywall placement="settings" step={2} onClose={jest.fn()} />)
  expect(screen.getByText(/This GitHub version cannot complete purchases/)).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Open in Google Play' })).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: /^Start free week/ })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Restore' })).toBeNull()
})

test('signed out, the shop shows the sign in card', async () => {
  await withInsets(<ShopScreen />)
  expect(screen.getByText('Sign in to shop')).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeOnTheScreen()
})

test('shop shows the odds right under the box buttons and hides paid boxes in Belgium', async () => {
  const shop = await withInsets(<ShopScreen />)
  const boxes = await screen.findAllByRole('button', { name: /mystery box(es)?, .*€$/ })
  expect(boxes).toHaveLength(3)
  expect(screen.getByLabelText('NORMAL: 75 %')).toBeOnTheScreen()
  expect(screen.getByLabelText('EPIC: 25 %')).toBeOnTheScreen()
  expect(screen.getByLabelText('LEGENDARY: Plus only')).toBeOnTheScreen()
  // One honest ribbon each: the coin pack and the box pack with the most per euro.
  expect(screen.getAllByText('Best value')).toHaveLength(2)
  await shop.unmount()

  mockRegion = 'BE'
  await withInsets(<ShopScreen />)
  expect(await screen.findByRole('button', { name: /^250 coins for/ })).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: /mystery box/ })).toBeNull()
  expect(screen.queryByTestId('odds')).toBeNull()
})

test('settings show the Plus row: an offer when free, the plan status for subscribers', async () => {
  const view = await withInsets(<PlusSection />)
  expect(screen.getByText(/Legendary outfits, drink buddies/)).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'See Plus' }))
  expect(openPlus).toHaveBeenCalledWith('settings')
  await view.unmount()

  usePlusStore.setState({ device: { active: true, until: '2027-12-14T00:00:00Z', plan: 'yearly', trial: false } })
  await withInsets(<PlusSection />)
  expect(screen.getByText('Plus yearly is active')).toBeOnTheScreen()
  expect(await screen.findByText(/^Renews on .* for 29,99 €/)).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: 'See Plus' })).toBeNull()
  expect(screen.getByText('Manage subscription')).toBeOnTheScreen()
})

test('the weekly upsell shows after a success once a week, stays for the day and never for subscribers', async () => {
  const card = (dayKey: string, success: boolean, weekKey = '2026-W51') => withInsets(<WeeklyUpsell weekKey={weekKey} dayKey={dayKey} success={success} />)
  let view = await card('2026-12-14', false)
  expect(screen.queryByText(/wants to wink at you/)).toBeNull()
  await view.unmount()

  view = await card('2026-12-14', true)
  expect(screen.getByText(/wants to wink at you/)).toBeOnTheScreen()
  await view.unmount()
  view = await card('2026-12-15', true)
  expect(screen.queryByText(/wants to wink at you/)).toBeNull()
  await view.unmount()

  view = await card('2026-12-21', true, '2026-W52')
  await fireEvent.press(screen.getByRole('button', { name: 'Dismiss' }))
  expect(screen.queryByText(/wants to wink at you/)).toBeNull()
  await view.unmount()

  usePlusStore.setState({ upsell: null, device: { active: true, until: null, plan: 'monthly', trial: false } })
  await card('2026-12-28', true, '2027-W01')
  expect(screen.queryByText(/wants to wink at you/)).toBeNull()
})

test('boxes the server refuses get a friendly message; Plus boxes lead to Plus', async () => {
  useApp.setState({ store: { plus: NO_PLUS, coins: 0, boxesBought: 1, opened: [], items: [] } })
  jest.mocked(openBox).mockRejectedValueOnce(new ApiError('validation', 409, 'No closed box with this source', 'NO_BOX'))
  let view = await withInsets(<BoxScreen />)
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This box is already open or has expired.'))
  await view.unmount()

  useApp.setState({ store: null, settings: { ...useApp.getState().settings, bonus: { '2026-12-14': 1 } } })
  jest.mocked(openBox).mockRejectedValueOnce(new ApiError('validation', 403, 'Plus is needed for this box', 'PLUS_REQUIRED'))
  view = await withInsets(<BoxScreen />)
  await waitFor(() => expect(router.replace).toHaveBeenCalledWith({ pathname: '/plus', params: { placement: 'bonus' } }))
  expect(toast).toHaveBeenCalledWith('This box opens with Plus.')
  await view.unmount()
})
