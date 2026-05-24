import { calculateRSI, normalizeTo100, computeCrowdingScore } from './crowding'

test('RSI returns 50 when insufficient data', () => {
  expect(calculateRSI([100, 101, 99], 14)).toBe(50)
})

test('RSI returns 100 for all-up series', () => {
  const closes = Array.from({ length: 20 }, (_, i) => 100 + i)
  expect(calculateRSI(closes, 14)).toBe(100)
})

test('RSI returns 0 for all-down series', () => {
  const closes = Array.from({ length: 20 }, (_, i) => 100 - i)
  expect(calculateRSI(closes, 14)).toBe(0)
})

test('normalizeTo100 scales value to 0–100 given history', () => {
  expect(normalizeTo100(5, [0, 10])).toBe(50)
  expect(normalizeTo100(0, [0, 10])).toBe(0)
  expect(normalizeTo100(10, [0, 10])).toBe(100)
})

test('computeCrowdingScore returns weighted average', () => {
  // rsi=80, relStrength=70, flow=60 → 80*0.4 + 70*0.3 + 60*0.3 = 32+21+18 = 71
  expect(computeCrowdingScore(80, 70, 60)).toBeCloseTo(71)
})
