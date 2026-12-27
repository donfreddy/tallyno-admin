import { describe, expect, it } from 'vitest'

import { refundsCsv } from '../labels'

const base = {
  id: 'ref-1',
  payment_id: 'pay-1',
  created_at: '2026-12-20T10:00:00.000Z',
  user_id: 'user-1',
  user_name: 'Awa',
  user_phone_masked: '+237******01',
  amount: 2000,
  currency: 'XAF',
  provider_ref: 'MP123',
  reason: 'DUPLICATE_PASS' as const,
}

describe('refundsCsv', () => {
  it('writes an open refund with nothing resolved yet', () => {
    const { header, rows } = refundsCsv([{ ...base, status: 'OPEN', resolved_at: null, resolved_by: null, resolution_ref: null }])
    expect(header).toHaveLength(rows[0].length)
    expect(rows[0]).toEqual(['2026-12-20T10:00:00.000Z', 'Awa', '+237******01', 'Pass payé deux fois', 2000, 'XAF', 'MP123', 'À rembourser', null, null, null, 'user-1', 'pay-1'])
  })

  it('names who refunded, or "Sans nom", and keeps an anonymised phone empty', () => {
    const { rows } = refundsCsv([
      { ...base, status: 'REFUNDED', resolved_at: '2026-12-21T09:00:00.000Z', resolved_by: { id: 'a', name: 'Paul' }, resolution_ref: 'TX9' },
      { ...base, user_phone_masked: null, status: 'WAIVED', resolved_at: '2026-12-21T09:00:00.000Z', resolved_by: { id: 'b', name: null }, resolution_ref: null },
    ])
    expect(rows[0].slice(7, 11)).toEqual(['Remboursé', '2026-12-21T09:00:00.000Z', 'Paul', 'TX9'])
    expect(rows[1][2]).toBeNull()
    expect(rows[1].slice(7, 10)).toEqual(['Abandonné', '2026-12-21T09:00:00.000Z', 'Sans nom'])
  })
})
