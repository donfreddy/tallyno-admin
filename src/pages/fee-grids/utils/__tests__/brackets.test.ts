import { describe, expect, it } from 'vitest'

import type { BracketRow } from '../brackets'

import { formatBasisPoints, localToIso, toBrackets, validateRows } from '../brackets'

const ok: BracketRow[] = [
  { max: 5000, type: 'FIXED', value: 100 },
  { max: 50000, type: 'PERCENTAGE', value: 150 },
  { max: null, type: 'PERCENTAGE', value: 100 },
]

describe('toBrackets', () => {
  it('starts at 0, follows the previous max plus one and opens the last bracket', () => {
    expect(toBrackets(ok)).toEqual([
      { min_amount: 0, max_amount: 5000, fee_type: 'FIXED', fee_value: 100 },
      { min_amount: 5001, max_amount: 50000, fee_type: 'PERCENTAGE', fee_value: 150 },
      { min_amount: 50001, max_amount: null, fee_type: 'PERCENTAGE', fee_value: 100 },
    ])
  })

  it('ignores a max typed on the last row', () => {
    expect(toBrackets([{ max: 999, type: 'FIXED', value: 5 }])).toEqual([{ min_amount: 0, max_amount: null, fee_type: 'FIXED', fee_value: 5 }])
  })
})

describe('validateRows', () => {
  it('accepts a clean rate card', () => {
    expect(validateRows(ok)).toEqual([])
  })

  it('needs at least one row and at most 20', () => {
    expect(validateRows([])).toHaveLength(1)
    expect(validateRows(Array.from({ length: 21 }, (_, i) => ({ max: (i + 1) * 10, type: 'FIXED' as const, value: 1 })))).toContain('20 tranches au maximum.')
  })

  it('rejects a non increasing upper bound and a missing one', () => {
    const decreasing = validateRows([{ max: 5000, type: 'FIXED', value: 1 }, { max: 4000, type: 'FIXED', value: 1 }, { max: null, type: 'FIXED', value: 1 }])
    expect(decreasing.some(e => e.startsWith('Tranche 2'))).toBe(true)
    const missing = validateRows([{ max: null, type: 'FIXED', value: 1 }, { max: null, type: 'FIXED', value: 1 }])
    expect(missing[0]).toContain('Tranche 1')
  })

  it('bounds fees: fixed and basis points', () => {
    expect(validateRows([{ max: null, type: 'PERCENTAGE', value: 10001 }])[0]).toContain('pourcentage')
    expect(validateRows([{ max: null, type: 'PERCENTAGE', value: 0 }])[0]).toContain('pourcentage')
    expect(validateRows([{ max: null, type: 'FIXED', value: 10_000_001 }])[0]).toContain('frais fixe')
    expect(validateRows([{ max: null, type: 'FIXED', value: -1 }])[0]).toContain('positive')
    expect(validateRows([{ max: null, type: 'FIXED', value: 1.5 }])[0]).toContain('positive')
    expect(validateRows([{ max: null, type: 'FIXED', value: 0 }])).toEqual([])
  })
})

describe('formatBasisPoints and localToIso', () => {
  it('formats basis points as a percentage', () => {
    expect(formatBasisPoints(150).replace(/[\u202F\xA0]/g, ' ')).toBe('1,50 %')
    expect(formatBasisPoints(10000).replace(/[\u202F\xA0]/g, ' ')).toBe('100,00 %')
  })

  it('turns a picked date into an ISO instant and rejects garbage', () => {
    expect(localToIso('2026-12-01T10:00')).toMatch(/^2026-12-01T\d\d:00:00\.000Z$/)
    expect(localToIso('')).toBeNull()
    expect(localToIso('nope')).toBeNull()
  })
})
