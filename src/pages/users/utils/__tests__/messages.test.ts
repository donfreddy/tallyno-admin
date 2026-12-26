import { describe, expect, it } from 'vitest'

import { periodStart } from '../messages'

describe('periodStart', () => {
  const now = new Date('2026-12-26T10:00:00Z')

  it.each([
    [7, '2026-12-20'],
    [30, '2026-11-27'],
    [90, '2026-09-28'],
  ])('starts the last %i days on %s, today included', (days, expected) => {
    expect(periodStart(days, now)).toBe(expected)
  })

  it('reads the day in UTC, as the API does', () => {
    expect(periodStart(1, new Date('2026-12-31T23:30:00Z'))).toBe('2026-12-31')
    expect(periodStart(1, new Date('2027-01-01T00:30:00Z'))).toBe('2027-01-01')
  })

  it('crosses a year', () => {
    expect(periodStart(7, new Date('2027-01-03T08:00:00Z'))).toBe('2026-12-28')
  })
})
