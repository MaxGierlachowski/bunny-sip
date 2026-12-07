import { isNewer } from '../appUpdate'

test('compares numeric release tags', () => {
  expect(isNewer('002', '001')).toBe(true)
  expect(isNewer('010', '009')).toBe(true)
  expect(isNewer('001', '001')).toBe(false)
  expect(isNewer('001', undefined)).toBe(true)
})
