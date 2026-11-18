import { describe, expect, it } from 'vitest'

import { isValidReason, toHeaderValue } from '../admin-reason'

describe('toHeaderValue', () => {
  it('keeps Latin-1 accents untouched', () => {
    expect(toHeaderValue('Paiement reçu à l\'agence, vérifié')).toBe('Paiement reçu à l\'agence, vérifié')
  })

  it('replaces typographic characters that fetch would reject', () => {
    expect(toHeaderValue('l\u2019utilisateur a payé \u2014 \u201Cok\u201D')).toBe('l\'utilisateur a payé - "ok"')
    expect(toHeaderValue('c\u0153ur')).toBe('coeur')
  })

  it('turns anything else outside Latin-1 into a question mark, so the header is always valid', () => {
    const value = toHeaderValue('ticket 12 \uD83D\uDE00 \u4E2D')
    expect(Array.from(value).every(char => char.charCodeAt(0) <= 0xFF)).toBe(true)
    expect(value).toContain('? ?')
    expect(value.startsWith('ticket 12')).toBe(true)
  })

  it('removes line breaks and control characters (no header injection)', () => {
    expect(toHeaderValue('a\r\nX-Evil: 1')).toBe('a  X-Evil: 1')
  })

  it('trims and caps at 500 characters', () => {
    expect(toHeaderValue('  ok merci  ')).toBe('ok merci')
    expect(toHeaderValue('x'.repeat(600))).toHaveLength(500)
  })
})

describe('isValidReason', () => {
  it('needs at least 5 meaningful characters', () => {
    expect(isValidReason('')).toBe(false)
    expect(isValidReason('   ok  ')).toBe(false)
    expect(isValidReason('ticket 118')).toBe(true)
  })
})
