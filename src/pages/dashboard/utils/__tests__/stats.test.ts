import { describe, expect, it } from 'vitest'

import { chartScale, computeDelta, failureRate, formatDelta, funnelRows, onTimeShare } from '../stats'

describe('computeDelta', () => {
  it('returns null when there is no previous period', () => {
    expect(computeDelta(10, undefined)).toBeNull()
  })

  it('computes a rounded percentage', () => {
    expect(computeDelta(128, 114)).toEqual({ percent: 12, direction: 'up' })
    expect(computeDelta(80, 100)).toEqual({ percent: -20, direction: 'down' })
    expect(computeDelta(100, 100)).toEqual({ percent: 0, direction: 'flat' })
  })

  it('does not divide by zero', () => {
    expect(computeDelta(5, 0)).toEqual({ percent: null, direction: 'up' })
    expect(computeDelta(0, 0)).toEqual({ percent: null, direction: 'flat' })
  })
})

describe('formatDelta', () => {
  it('formats signs and the special cases', () => {
    expect(formatDelta(computeDelta(128, 114))).toBe('+12 %')
    expect(formatDelta(computeDelta(80, 100))).toBe('-20 %')
    expect(formatDelta(computeDelta(5, 0))).toBe('Nouveau')
    expect(formatDelta(computeDelta(0, 0))).toBe('Stable')
    expect(formatDelta(null)).toBe('')
  })
})

describe('chartScale', () => {
  it('always contains the max and uses 4 equal integer steps', () => {
    for (const max of [0, 1, 3, 7, 18, 99, 100, 431, 1999, 123456]) {
      const { top, ticks } = chartScale(max)
      expect(top).toBeGreaterThanOrEqual(max)
      expect(ticks).toHaveLength(5)
      expect(ticks[4]).toBe(top)
      const step = ticks[1] - ticks[0]
      expect(Number.isInteger(step)).toBe(true)
      expect(ticks.every((t, i) => t === i * step)).toBe(true)
    }
  })

  it('gives readable round steps', () => {
    expect(chartScale(0).ticks).toEqual([0, 1, 2, 3, 4])
    expect(chartScale(18).ticks).toEqual([0, 5, 10, 15, 20])
    // 431 needs a step above 100 (top 400 is too low): the next round step is 200.
    expect(chartScale(431)).toEqual({ top: 800, ticks: [0, 200, 400, 600, 800] })
  })
})

describe('funnelRows', () => {
  it('labels steps and computes shares of the cohort', () => {
    const rows = funnelRows([
      { key: 'signed_up', count: 128 },
      { key: 'created_group', count: 71 },
      { key: 'first_round_settled', count: 18 },
    ], 128)
    expect(rows.map(r => r.percent)).toEqual([100, 55, 14])
    expect(rows[0].label).toBe('Inscrits')
  })

  it('handles an empty cohort and unknown keys', () => {
    expect(funnelRows([{ key: 'mystery', count: 0 }], 0)).toEqual([{ key: 'mystery', label: 'mystery', count: 0, percent: 0 }])
  })
})

describe('onTimeShare and failureRate', () => {
  it('return null when nothing closed or left the queue', () => {
    expect(onTimeShare(0, 0)).toBeNull()
    expect(failureRate(0, 0)).toBeNull()
  })

  it('compute rounded shares', () => {
    expect(onTimeShare(82, 18)).toBe(82)
    expect(failureRate(97, 3)).toBe(3)
  })
})
