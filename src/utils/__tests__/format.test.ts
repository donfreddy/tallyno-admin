import { describe, expect, it } from 'vitest'

import { count, formatAmount } from '../format'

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

describe('count', () => {
  it('agrees the noun the French way: 0 and 1 singular, 2 and more plural', () => {
    expect(count(0, 'ligne')).toBe('0 ligne')
    expect(count(1, 'ligne')).toBe('1 ligne')
    expect(count(2, 'ligne')).toBe('2 lignes')
    expect(count(4, 'élément')).toBe('4 éléments')
  })

  it('takes a plural that is not noun + s, and groups thousands', () => {
    expect(count(3, 'SMS', 'SMS')).toBe('3 SMS')
    expect(count(2, 'appareil déconnecté', 'appareils déconnectés')).toBe('2 appareils déconnectés')
    expect(normalise(count(1200, 'utilisateur'))).toBe('1 200 utilisateurs')
  })
})
