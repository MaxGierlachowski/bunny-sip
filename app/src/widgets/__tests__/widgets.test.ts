import { Platform } from 'react-native'
import { requestPinWidget, requestWidgetUpdate, type WidgetTaskHandlerProps } from 'react-native-android-widget'
// The library's own JSX walker, whose output the native side draws. The package index does not export it (only the
// native WidgetPreview uses it publicly), so the test imports the source file.
import { buildWidgetTree } from 'react-native-android-widget/src/api/build-widget-tree'
import { newEntry, type Cup } from '@shared/index.ts'
import { usePlusStore } from '@/features/plus/state'
import { syncNow } from '@/lib/sync'
import { toast } from '@/lib/toast'
import { useApp } from '@/store'
import { widgetData } from '../data'
import { addWidget } from '../pin'
import { widgetTaskHandler } from '../task'
import { ADD_CUP, PLUS_URI, QUICK, renderBunnySip, SMALL } from '../widgets'

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))
jest.mock('react-native-android-widget', () => ({
  ...jest.requireActual('react-native-android-widget'),
  registerWidgetTaskHandler: jest.fn(),
  requestWidgetUpdate: jest.fn(async () => undefined),
  requestPinWidget: jest.fn(async () => true),
}))
jest.mock('@/lib/toast', () => ({ toast: jest.fn() }))
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))
jest.mock('@/lib/sync', () => ({ syncNow: jest.fn(async () => true) }))

const NOW = new Date(2026, 11, 14, 15, 0)
const CUPS: Cup[] = [
  { id: 'a', name: 'Glas', drink: 'water', amountMl: 250 },
  { id: 'b', name: 'Tee', drink: 'tea', amountMl: 300 },
  { id: 'c', name: 'Flasche', drink: 'water', amountMl: 500 },
  { id: 'd', name: 'Kaffee', drink: 'coffee', amountMl: 200 },
]
const initial = useApp.getState()
const PLUS = { active: true, until: '2027-12-14T00:00:00.000Z', plan: 'yearly' as const, trial: false }
const FREE = { active: false, until: null, plan: null, trial: false }

beforeEach(() => {
  jest.clearAllMocks()
  jest.replaceProperty(Platform, 'OS', 'android')
  useApp.setState({
    ...initial,
    store: null,
    entries: [newEntry({ drink: 'water', amountMl: 1050, loggedAt: new Date(2026, 11, 14, 9) }, NOW)],
    settings: { ...initial.settings, goalMl: 2000, units: 'ml', dayStart: '04:00', cups: CUPS },
  })
  usePlusStore.setState({ device: FREE })
})

const click = (cupId: string, renderWidget = jest.fn()): WidgetTaskHandlerProps => ({
  widgetInfo: { widgetName: QUICK, widgetId: 1, width: 250, height: 110, screenInfo: {} as never },
  widgetAction: 'WIDGET_CLICK',
  clickAction: ADD_CUP,
  clickActionData: { cupId },
  renderWidget,
})

test('widget data: today of the goal, percent and the first three cups', () => {
  const data = widgetData(useApp.getState(), true, NOW)
  expect(data.amount).toMatch(/^1[.,]050 ml$/)
  expect(data.goal).toMatch(/2[.,]000 ml$/)
  expect(data.percent).toBe(53)
  expect(data.cups.map((c) => [c.id, c.label, c.icon])).toEqual([
    ['a', '250', 'glass-water'],
    ['b', '300', 'leaf'],
    ['c', '500', 'glass-water'],
  ])
  expect(data.locked).toBe(false)
  expect(widgetData(useApp.getState(), false, NOW).locked).toBe(true)
  expect(data.theme).toBe('erdbeere')
  useApp.setState((s) => ({ settings: { ...s.settings, colorTheme: 'salbei' } }))
  expect(widgetData(useApp.getState(), true, NOW).theme).toBe('salbei')
})

test('a tapped cup logs the drink for Plus, redraws both widgets and syncs', async () => {
  usePlusStore.setState({ device: PLUS })
  const renderWidget = jest.fn()
  await widgetTaskHandler(click('b', renderWidget))
  const last = useApp.getState().entries.at(-1)
  expect(useApp.getState().entries).toHaveLength(2)
  expect(last).toMatchObject({ drink: 'tea', amountMl: 300 })
  expect(jest.mocked(requestWidgetUpdate).mock.calls.map(([p]) => p.widgetName)).toEqual([SMALL, QUICK])
  expect(syncNow).toHaveBeenCalledTimes(1)
})

test('a tapped cup logs nothing for free users and redraws the widget locked', async () => {
  const renderWidget = jest.fn()
  await widgetTaskHandler(click('a', renderWidget))
  expect(useApp.getState().entries).toHaveLength(1)
  expect(syncNow).not.toHaveBeenCalled()
  expect(renderWidget).toHaveBeenCalledTimes(1)
  expect(renderWidget.mock.calls[0][0].light.props.data.locked).toBe(true)
})

test('an unknown cup or a deleted widget logs nothing', async () => {
  usePlusStore.setState({ device: PLUS })
  await widgetTaskHandler(click('zzz'))
  await widgetTaskHandler({ ...click('a'), widgetAction: 'WIDGET_DELETED' })
  expect(useApp.getState().entries).toHaveLength(1)
})

type Node = { type: string; props: { clickAction?: string; clickActionData?: unknown }; children?: Node[] }
const nodes = (node: Node): Node[] => [node, ...(node.children ?? []).flatMap(nodes)]
const built = (plus: boolean) => nodes(buildWidgetTree(renderBunnySip(QUICK, widgetData(useApp.getState(), plus, NOW)).light) as never)
const clicks = (list: Node[]) => list.filter((n) => n.props.clickAction).map((n) => [n.props.clickAction, n.props.clickActionData])

test('every tap on the locked widget opens the paywall', () => {
  const list = clicks(built(false))
  expect(list.length).toBeGreaterThan(0)
  expect(list.every(([action, data]) => action === 'OPEN_URI' && (data as { uri: string }).uri === PLUS_URI)).toBe(true)
  expect(PLUS_URI).toBe('bunnysip://plus?placement=widget')
})

test('the unlocked widget opens the app and has three quick add cups', () => {
  expect(clicks(built(true))).toEqual([
    ['OPEN_APP', {}],
    [ADD_CUP, { cupId: 'a' }],
    [ADD_CUP, { cupId: 'b' }],
    [ADD_CUP, { cupId: 'c' }],
  ])
})

test('widget data in oz', () => {
  useApp.setState({ settings: { ...useApp.getState().settings, units: 'oz', goalMl: 2366 } })
  const data = widgetData(useApp.getState(), true, NOW)
  expect(data.amount).toBe('36 oz')
  expect(data.goal).toMatch(/80 oz$/)
  expect(data.cups.map((c) => c.label)).toEqual(['8', '10', '17'])
})

test('the day start decides which day a late drink counts for', () => {
  useApp.setState({ entries: [newEntry({ drink: 'water', amountMl: 400, loggedAt: new Date(2026, 11, 15, 2, 30) }, NOW)] })
  // 03:00 is still the 14th (day start 04:00), 05:00 is a new day.
  expect(widgetData(useApp.getState(), true, new Date(2026, 11, 15, 3, 0)).amount).toBe('400 ml')
  expect(widgetData(useApp.getState(), true, new Date(2026, 11, 15, 5, 0))).toMatchObject({ amount: '0 ml', percent: 0 })
})

test('both widgets build into a native widget tree, light and dark, locked and unlocked', () => {
  const types = (node: { type: string; children?: unknown[] }): string[] => [node.type, ...(node.children ?? []).flatMap((c) => types(c as never))]
  for (const name of [SMALL, QUICK])
    for (const plus of [true, false]) {
      const { light, dark } = renderBunnySip(name, widgetData(useApp.getState(), plus, NOW))
      for (const jsx of [light, dark]) {
        const found = types(buildWidgetTree(jsx) as never)
        expect(found).toContain('ImageWidget')
        expect(found.includes('SvgWidget')).toBe(name === QUICK)
      }
    }
})

/* eslint-disable @typescript-eslint/no-require-imports -- a fresh module registry per platform needs require */
test('the task handler is only registered on Android', () => {
  const registered = (os: 'web' | 'android') => {
    let calls = 0
    jest.isolateModules(() => {
      jest.replaceProperty(require('react-native').Platform, 'OS', os)
      require('..')
      calls = require('react-native-android-widget').registerWidgetTaskHandler.mock.calls.length
    })
    return calls
  }
  expect(registered('web')).toBe(0)
  expect(registered('android')).toBe(1)
})

test('Add widget pins the quick add widget for Plus, the small one otherwise, and explains the manual way', async () => {
  await addWidget()
  expect(requestPinWidget).toHaveBeenLastCalledWith({ widgetName: SMALL })
  usePlusStore.setState({ device: PLUS })
  await addWidget()
  expect(requestPinWidget).toHaveBeenLastCalledWith({ widgetName: QUICK })
  expect(toast).not.toHaveBeenCalled()
  jest.mocked(requestPinWidget).mockResolvedValueOnce(false)
  await addWidget()
  expect(toast).toHaveBeenCalledWith(expect.stringMatching(/Long press your home screen/))
})
