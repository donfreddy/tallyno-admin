import { describe, expect, it } from 'vitest'

import { maskPhone, toE164 } from '../phone'

describe('toE164', () => {
  it.each([
    ['+237671842701', '+237671842701'],
    ['+237 6 71 84 27 01', '+237671842701'],
    ['+237 (671) 84-27-01', '+237671842701'],
    ['00237671842701', '+237671842701'],
    ['  +225.07.12.34.56.78 ', '+2250712345678'],
  ])('normalises %s', (input, expected) => {
    expect(toE164(input)).toBe(expected)
  })

  it.each([
    ['', 'empty'],
    ['671842701', 'no country code'],
    ['+0123456789', 'leading zero after plus'],
    ['+23767', 'too short'],
    ['+2376718427019999999', 'too long'],
    ['+237abc842701', 'letters'],
  ])('rejects %s (%s)', (input) => {
    expect(toE164(input)).toBeNull()
  })
})

describe('maskPhone', () => {
  it('keeps the country prefix and the last two digits', () => {
    expect(maskPhone('+237671842701')).toBe('+237 ••••••• 01')
  })

  it('returns very short values untouched', () => {
    expect(maskPhone('+23')).toBe('+23')
  })
})
