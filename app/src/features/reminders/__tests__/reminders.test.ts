import * as Notifications from 'expo-notifications'
import { planReminders } from '@shared/index.ts'
import { useApp } from '@/store'
import { handleReminderAction, requestReminders, scheduleReminders, startReminders } from '..'

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}))

const mockResponseListeners: ((r: unknown) => void)[] = []
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5 },
  IosAuthorizationStatus: { PROVISIONAL: 3, EPHEMERAL: 4 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  setNotificationCategoryAsync: jest.fn(async () => ({})),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted', canAskAgain: true })),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  addNotificationResponseReceivedListener: jest.fn((fn: (r: unknown) => void) => {
    mockResponseListeners.push(fn)
    return { remove: jest.fn() }
  }),
  getLastNotificationResponseAsync: jest.fn(async () => null),
  clearLastNotificationResponseAsync: jest.fn(async () => undefined),
}))

const N = jest.mocked(Notifications)
// A morning with nothing logged yet: reminders every 90 min from 07:00.
const NOW = new Date(2026, 11, 7, 6, 30)
const initial = useApp.getState()

beforeEach(() => {
  jest.clearAllMocks()
  useApp.setState({ ...initial, entries: [], settings: { ...initial.settings, reminders: { enabled: true, intervalMin: 90, smart: true } } })
})

test('reschedules exactly the planReminders() times with the Active level, category and channel', async () => {
  await scheduleReminders(NOW)
  const { settings, entries } = useApp.getState()
  const planned = planReminders(settings, entries, NOW)
  expect(planned.length).toBeGreaterThan(0)
  expect(N.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1)
  const calls = N.scheduleNotificationAsync.mock.calls.map(([req]) => req)
  expect(calls.map((r) => (r.trigger as { date: Date }).date)).toEqual(planned)
  expect(calls[0].content).toMatchObject({ categoryIdentifier: 'sip', interruptionLevel: 'active' })
  expect(calls[0].content.body).toBeTruthy()
  expect(calls[0].trigger).toMatchObject({ type: 'date', channelId: 'sip-reminders' })
  expect(N.setNotificationChannelAsync).toHaveBeenCalledWith('sip-reminders', expect.objectContaining({ name: 'Sip reminders', importance: 5 }))
  expect(N.setNotificationCategoryAsync).toHaveBeenCalledWith('sip', [
    expect.objectContaining({ identifier: 'log-250', options: { opensAppToForeground: false } }),
  ])
})

test('reminders off or permission missing: everything is cancelled, nothing scheduled', async () => {
  useApp.getState().updateSettings({ reminders: { enabled: false, intervalMin: 90, smart: true } })
  await scheduleReminders(NOW)
  expect(N.cancelAllScheduledNotificationsAsync).toHaveBeenCalled()
  expect(N.scheduleNotificationAsync).not.toHaveBeenCalled()

  useApp.getState().updateSettings({ reminders: { enabled: true, intervalMin: 90, smart: true } })
  N.getPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: false } as never)
  await scheduleReminders(NOW)
  expect(N.scheduleNotificationAsync).not.toHaveBeenCalled()
})

test('requestReminders asks the OS, turns reminders on and schedules', async () => {
  useApp.getState().updateSettings({ reminders: { enabled: false, intervalMin: 120, smart: true } })
  N.getPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'undetermined', canAskAgain: true } as never)
  expect(await requestReminders()).toBe(true)
  expect(N.requestPermissionsAsync).toHaveBeenCalled()
  expect(useApp.getState().settings.reminders).toEqual({ enabled: true, intervalMin: 120, smart: true })
})

test('denied permission keeps reminders off', async () => {
  useApp.getState().updateSettings({ reminders: { enabled: false, intervalMin: 90, smart: true } })
  N.getPermissionsAsync.mockResolvedValue({ granted: false, status: 'undetermined', canAskAgain: true } as never)
  N.requestPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: false } as never)
  expect(await requestReminders()).toBe(false)
  expect(useApp.getState().settings.reminders.enabled).toBe(false)
  N.getPermissionsAsync.mockResolvedValue({ granted: true, status: 'granted', canAskAgain: true } as never)
})

test('the "Log 250 ml" action logs water, confirms in place and reschedules', async () => {
  handleReminderAction('log-250', 'reminder-1')
  const [entry] = useApp.getState().entries
  expect(entry).toMatchObject({ drink: 'water', amountMl: 250 })
  await new Promise((r) => setTimeout(r, 0))
  expect(N.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({ identifier: 'reminder-1', content: expect.objectContaining({ title: 'Logged 250 ml' }) }))
  expect(N.cancelAllScheduledNotificationsAsync).toHaveBeenCalled()

  handleReminderAction('expo.modules.notifications.actions.DEFAULT', 'reminder-2')
  expect(useApp.getState().entries).toHaveLength(1)
})

test('startReminders handles action responses once, including the one that launched the app', async () => {
  const response = { actionIdentifier: 'log-250', notification: { date: 1, request: { identifier: 'r1' } } }
  N.getLastNotificationResponseAsync.mockResolvedValueOnce(response as never)
  const stop = startReminders()
  await new Promise((r) => setTimeout(r, 0))
  mockResponseListeners.at(-1)!(response)
  expect(useApp.getState().entries).toHaveLength(1)
  expect(N.clearLastNotificationResponseAsync).toHaveBeenCalled()
  stop()
})
