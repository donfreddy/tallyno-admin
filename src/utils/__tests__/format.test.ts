import { describe, expect, it } from 'vitest'

import { formatAmount } from '../format'

// Intl uses a narrow no-break space as the thousands separator in fr-FR.
const normalise = (s: string) => s.replace(/[\u202F\xA0]/g, ' ')

describe('formatAmount', () => {
  it('shows XAF with no decimals', () => {
    expect(normalise(formatAmount(3500, 'XAF'))).toBe('3 500 XAF')
    expect(normalise(formatAmount(1_200_000))).toBe('1 200 000 XAF')
  })

  it('prints every currency in whole units, as stored', () => {
    expect(normalise(formatAmount(500, 'GHS'))).toBe('500 GHS')
    expect(normalise(formatAmount(12_550, 'NGN'))).toBe('12 550 NGN')
    expect(normalise(formatAmount(100, 'EUR'))).toBe('100 EUR')
  })
})
