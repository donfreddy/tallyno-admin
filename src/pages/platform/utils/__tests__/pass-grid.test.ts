import { describe, expect, it } from 'vitest'

import type { PassTier } from '@/services/api/platform.api'

import { tierLabel, tontineCapLabel } from '../pass-grid'

const GRID: PassTier[] = [
  { up_to: 12, price: 5000, messages: 150 },
  { up_to: 25, price: 10000, messages: 300 },
  { up_to: null, price: 20000, messages: 600 },
]

describe('tierLabel', () => {
  it('reads each tier from the one before it', () => {
    expect(GRID.map((_, i) => tierLabel(GRID, i))).toEqual([
      'Jusqu\'à 12 tours',
      '13 à 25 tours',
      '26 tours et plus',
    ])
  })

  it('a grid of one open tier covers every size', () => {
    expect(tierLabel([{ up_to: null, price: 5000, messages: 150 }], 0)).toBe('Toutes les tailles')
  })
})

describe('tontineCapLabel', () => {
  it('says whether the cap is applied', () => {
    expect(tontineCapLabel(2, true)).toBe('2 • appliqué')
    expect(tontineCapLabel(2, false)).toBe('2 • pas appliqué tant que le Pro n\'est pas vendu')
  })

  it('an older API gives the number alone', () => {
    expect(tontineCapLabel(2)).toBe('2')
  })
})
