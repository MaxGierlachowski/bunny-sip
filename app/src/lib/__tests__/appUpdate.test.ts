import type * as AppUpdate from '../appUpdate'

jest.mock('expo-file-system', () => ({ DownloadTask: jest.fn(), File: jest.fn(), Paths: {} }))
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn() }))

const latest = (url: string) => {
  globalThis.fetch = jest.fn(async () => ({ ok: true, url }) as Response)
}
function load(release: string) {
  process.env.EXPO_PUBLIC_RELEASE = release
  let module!: typeof AppUpdate
  jest.isolateModules(() => {
    module = jest.requireActual('../appUpdate')
  })
  return module.apkUpdater
}

test('the newest numeric release becomes the APK download URL', async () => {
  const updater = load('006')
  latest('https://github.com/MaxGierlachowski/bunny-sip/releases/tag/007')
  expect(await updater.find()).toEqual({ tag: '007', apkUrl: 'https://github.com/MaxGierlachowski/bunny-sip/releases/download/007/BunnySip-007.apk' })
})

test('the installed release or anything that is not a number is no update', async () => {
  const updater = load('010')
  for (const tag of ['010', '009', '9e9', '1.0', '12%2F..%2Fevil', '010/../../x', ' 12', '0x20']) {
    latest(`https://github.com/MaxGierlachowski/bunny-sip/releases/tag/${tag}`)
    expect(await updater.find()).toBeNull()
  }
})
