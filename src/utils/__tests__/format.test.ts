import { describe, expect, it } from 'vitest'

import { formatAmount } from '../format'

// Intl uses a narrow no-break space as the thousands separator in fr-FR.
const normalise = (s: string) => s.replace(/[\u202F\xA0]/g, ' ')

describe('formatAmount', () => {
  it('shows XAF with no decimals', () => {
    expect(normalise(formatAmount(3500, 'XAF'))).toBe('3 500 XAF')
    expect(normalise(formatAmount(1_200_000))).toBe('1 200 000 XAF')
  })

  it('treats GHS and NGN amounts as minor units', () => {
    expect(normalise(formatAmount(12_550, 'GHS'))).toBe('125,50 GHS')
  })

  it('falls back to two decimals for an unknown currency', () => {
    expect(normalise(formatAmount(100, 'EUR'))).toBe('1,00 EUR')
  })
})
