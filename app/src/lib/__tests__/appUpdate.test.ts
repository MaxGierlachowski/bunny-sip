import { findUpdate, isNewer } from '../appUpdate'

jest.mock('expo-file-system', () => ({ DownloadTask: jest.fn(), File: jest.fn(), Paths: {} }))
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn() }))

test('compares numeric release tags', () => {
  expect(isNewer('002', '001')).toBe(true)
  expect(isNewer('010', '009')).toBe(true)
  expect(isNewer('001', '001')).toBe(false)
  expect(isNewer('001', undefined)).toBe(true)
})

const latest = (url: string) => {
  globalThis.fetch = jest.fn(async () => ({ ok: true, url }) as Response)
}

test('the newest numeric release becomes the APK download URL', async () => {
  latest('https://github.com/MaxGierlachowski/bunny-sip/releases/tag/007')
  expect(await findUpdate()).toEqual({ tag: '007', apkUrl: 'https://github.com/MaxGierlachowski/bunny-sip/releases/download/007/BunnySip-007.apk' })
})

test('a tag that is not purely numeric is never turned into a download URL', async () => {
  for (const tag of ['9e9', '1.0', '12%2F..%2Fevil', '010/../../x', ' 12', '0x20']) {
    latest(`https://github.com/MaxGierlachowski/bunny-sip/releases/tag/${tag}`)
    expect(await findUpdate()).toBeNull()
  }
})
