import { describe, expect, it } from 'vitest'

import { describePayment, describeSettleResult } from '../labels'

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
    expect(describePayment({ kind: 'TONTINE_PACT', duration: 'ONE_TIME' })).toBe('Pass tontine')
  })
})
