import type * as Analytics from '../analytics'

jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined } }))

const API = 'https://analytics.example/api'
const settle = () => new Promise((done) => setTimeout(done, 0))

/** The module as a build with (or without) an analytics server loads it. */
async function load(url?: string): Promise<typeof Analytics> {
  process.env.EXPO_PUBLIC_ANALYTICS_URL = url
  if (!url) delete process.env.EXPO_PUBLIC_ANALYTICS_URL
  let module!: typeof Analytics
  jest.isolateModules(() => {
    module = jest.requireActual('../analytics')
  })
  // Loading Expo replaces fetch, so the mock comes after it.
  globalThis.fetch = fetchMock as never
  // Reads the empty storage.
  await settle()
  return module
}

const answer = (status: number) => ({ status }) as Response
const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>()
const sent = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body as string).payload)

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(answer(200))
})

test('sends nothing before the user agrees, then everything in order under a random id', async () => {
  const { analytics, track } = await load(API)
  track('app_installed')
  track('onboarding_step', { step: 'hello' })
  await settle()
  expect(fetchMock).not.toHaveBeenCalled()

  void analytics.setConsent(true)
  await settle()
  const { id } = analytics.getState()
  expect(id).toMatch(/^[0-9a-f-]{36}$/)
  expect(analytics.pending()).toEqual([])
  expect(sent().map((e) => [e.name, e.profileId])).toEqual([
    ['app_installed', id],
    ['onboarding_step', id],
  ])
  expect(sent()[1].properties).toMatchObject({ step: 'hello', __deviceId: id, __ip: '127.0.0.1' })
  expect(fetchMock.mock.calls[0][0]).toBe(`${API}/track`)
})

test('a no drops what was collected and stops tracking; the id is gone after a withdrawal', async () => {
  const { analytics, track } = await load(API)
  track('app_installed')
  void analytics.setConsent(false)
  track('app_opened')
  await settle()
  expect(fetchMock).not.toHaveBeenCalled()
  expect(analytics.pending()).toEqual([])

  void analytics.setConsent(true)
  const first = analytics.getState().id
  void analytics.setConsent(false)
  expect(analytics.getState().id).toBeNull()
  void analytics.setConsent(true)
  expect(analytics.getState().id).not.toBe(first)
})

test('keeps events while offline or the server is down, drops refused ones', async () => {
  const { analytics, track } = await load(API)
  void analytics.setConsent(true)
  fetchMock.mockRejectedValueOnce(new Error('offline'))
  track('app_opened')
  await settle()
  expect(analytics.pending()).toHaveLength(1)

  fetchMock.mockResolvedValueOnce(answer(503))
  await analytics.flush()
  expect(analytics.pending()).toHaveLength(1)

  fetchMock.mockResolvedValueOnce(answer(400))
  await analytics.flush()
  expect(analytics.pending()).toEqual([])
})

test('builds without an analytics server track nothing', async () => {
  const { analytics, analyticsAvailable, track } = await load()
  void analytics.setConsent(true)
  track('app_opened')
  await settle()
  expect(analyticsAvailable).toBe(false)
  expect(fetchMock).not.toHaveBeenCalled()
  expect(analytics.pending()).toEqual([])
})
