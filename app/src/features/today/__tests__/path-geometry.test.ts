import { PATH_LENGTH, PATH_TOP, freeSide, lengthAt, pointAt, trail } from '../path-geometry'

test('the trail starts and ends in the middle and runs top to bottom', () => {
  expect(pointAt(0, 400)).toEqual({ x: 200, y: PATH_TOP })
  expect(pointAt(1, 400).x).toBeCloseTo(200)
  expect(pointAt(1, 400).y).toBe(PATH_TOP + PATH_LENGTH)
})

test('the walked length grows to the whole trail', () => {
  const { length } = trail(400)
  expect(lengthAt(0, 400)).toBe(0)
  expect(lengthAt(0.5, 400)).toBeGreaterThan(length * 0.45)
  expect(lengthAt(1, 400)).toBeCloseTo(length, 5)
})

test('signs go on the side away from the trail', () => {
  // At 1/8 the trail swings right, at 3/8 left.
  expect(pointAt(0.125, 400).x).toBeGreaterThan(200)
  expect(freeSide(0.125)).toBe('left')
  expect(freeSide(0.375)).toBe('right')
})
