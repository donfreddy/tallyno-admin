import { describe, expect, it } from 'vitest'

import { describePayment, describeSettleResult, paymentsCsv, paymentsListQuery } from '../labels'

describe('describeSettleResult', () => {
  it('says plainly when the call changed nothing', () => {
    const [notice] = describeSettleResult({ id: '1', status: 'SUCCEEDED', changed: false }, 'confirm')
    expect(notice.type).toBe('info')
    expect(notice.message).toContain('déjà')
  })

  it('tells the second admin that someone else is on it', () => {
    const [notice] = describeSettleResult({ id: '1', status: 'PENDING', changed: false }, 'confirm')
    expect(notice.type).toBe('info')
    expect(notice.message).toContain('autre administrateur')
  })

  it('confirms a change, and warns when money is owed back', () => {
    const notices = describeSettleResult({ id: '1', status: 'SUCCEEDED', changed: true, needs_refund: true }, 'confirm')
    expect(notices.map(n => n.type)).toEqual(['success', 'warning'])
    expect(notices[1].message).toContain('remboursement')
  })

  it('warns when a referral credit was not consumed', () => {
    const notices = describeSettleResult({ id: '1', status: 'SUCCEEDED', changed: true, credit_not_consumed: true }, 'confirm')
    expect(notices[1].message).toContain('crédit de parrainage')
  })

  it('falls back to a plain success when the API sends no body', () => {
    expect(describeSettleResult(undefined, 'fail')).toEqual([{ type: 'success', message: 'Paiement marqué en échec.' }])
  })
})

describe('describePayment', () => {
  it('shows a subscription with its duration and a Pass without one', () => {
    expect(describePayment({ kind: 'SUBSCRIPTION', duration: 'MONTH_3' })).toBe('Abonnement, 3 mois')
    expect(describePayment({ kind: 'TONTINE_PACT', duration: 'ONE_TIME' })).toBe('Pass du cycle')
  })
})

describe('paymentsCsv', () => {
  it('writes one line per payment, phone masked, labels in French', () => {
    const { header, rows } = paymentsCsv([{
      id: 'pay-1',
      created_at: '2026-12-20T10:00:00.000Z',
      user_id: 'user-1',
      user_name: 'Awa',
      user_phone_masked: '+237******01',
      kind: 'TONTINE_PACT',
      scope_id: null,
      duration: 'ONE_TIME',
      amount: 2000,
      currency: 'XAF',
      country_code: 'CM',
      status: 'SUCCEEDED',
      provider_ref: 'MP123',
      voucher_code: null,
      discount_amount: null,
      credit_amount: 500,
    }])
    expect(header).toHaveLength(rows[0].length)
    expect(header).toContain('Téléphone (masqué)')
    expect(header[0]).toBe('Date (heure de Douala)')
    expect(rows).toEqual([['2026-12-20 11:00', 'Awa', '+237******01', 'Pass du cycle', 2000, 'XAF', 'CM', 'Réussi', 'MP123', null, null, 500, 'user-1', 'pay-1']])
  })
})

describe('paymentsListQuery', () => {
  it('reads the tab, or the one payment opened from the inbox whatever its status', () => {
    expect(paymentsListQuery('PENDING', undefined)).toEqual({ status: 'PENDING' })
    expect(paymentsListQuery(undefined, undefined)).toEqual({ status: undefined })
    expect(paymentsListQuery('PENDING', 'p1')).toEqual({ id: 'p1' })
  })
})
