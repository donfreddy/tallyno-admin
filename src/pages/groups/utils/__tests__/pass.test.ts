import { describe, expect, it } from 'vitest'

import type { GroupPass } from '@/services/api/groups.api'

import { passRows } from '../pass'

function pass(over: Partial<GroupPass> = {}): GroupPass {
  return {
    cycle_number: 2,
    state: 'PASS',
    enforced: true,
    trial_ends_at: null,
    price: null,
    list_price: 5000,
    messages: { used: 12, quota: 150, level: 'OK' },
    paid_at: '2027-02-10T09:00:00.000Z',
    amount: 5000,
    reference: 'PACT_AB12',
    ...over,
  }
}

const plain = (s: string) => s.replace(/\u202F|\xA0/g, ' ')
function row(p: GroupPass, label: string) {
  const found = passRows(p).find(r => r.label === label)
  return found ? plain(found.value) : undefined
}

describe('passRows', () => {
  it('a Pass that was bought shows its payment, with the reference to search', () => {
    const p = pass()
    expect(row(p, 'État')).toBe('Acheté')
    expect(row(p, 'Messages payants')).toBe('12 sur 150')
    expect(row(p, 'Montant')).toBe('5 000 XAF')
    expect(row(p, 'Référence du paiement')).toBe('PACT_AB12')
    expect(row(p, 'Payé le')).toBeDefined()
    // Nothing left to pay once it is bought.
    expect(row(p, 'À payer pour l\'activer')).toBeUndefined()
  })

  it('a Pass covered by a credit or a voucher says why it cost nothing', () => {
    expect(row(pass({ amount: 0 }), 'Montant')).toBe('0, couvert par un crédit ou un bon')
  })

  it('an offered Pass has no payment rows', () => {
    const p = pass({ state: 'FOUNDER', paid_at: null, amount: null, reference: null })
    expect(row(p, 'État')).toBe('Offert (groupe fondateur)')
    expect(passRows(p).map(r => r.label)).toEqual(['État', 'Messages payants'])
  })

  it('a trial says when it ends and what there is to pay', () => {
    const p = pass({ state: 'TRIAL', trial_ends_at: '2027-04-01T00:00:00.000Z', price: 5000, paid_at: null, amount: null, reference: null })
    expect(passRows(p).map(r => r.label)).toEqual(['État', 'Fin de l\'essai', 'À payer pour l\'activer', 'Messages payants'])
    expect(row(p, 'À payer pour l\'activer')).toBe('5 000 XAF')
    const over = pass({ state: 'FREE', trial_ends_at: '2027-04-01T00:00:00.000Z', price: 5000, paid_at: null })
    expect(passRows(over).map(r => r.label)).toContain('Essai fini le')
  })

  it('says when the paid messages run low, then out', () => {
    expect(row(pass({ messages: { used: 120, quota: 150, level: 'LOW' } }), 'Messages payants'))
      .toBe('120 sur 150, bientôt épuisés (une alerte part au bureau, une fois par cycle)')
    expect(row(pass({ messages: { used: 150, quota: 150, level: 'SPENT' } }), 'Messages payants'))
      .toBe('150 sur 150, épuisés (les rappels continuent par notification)')
  })

  it('says that nothing is locked while the price is off', () => {
    expect(row(pass({ state: 'FREE', enforced: false, paid_at: null }), 'État'))
      .toBe('Sans Pass (prix pas activé, rien n\'est verrouillé)')
  })

  it('asks for nothing while the price is off: the price is only planned', () => {
    const p = pass({ state: 'FREE', enforced: false, price: 5000, paid_at: null, amount: null, reference: null })
    expect(row(p, 'À payer pour l\'activer')).toBeUndefined()
    expect(row(p, 'Prix prévu')).toBe('5 000 XAF, pas encore demandé')
    // Messages still go while nothing is sold: the count stays.
    expect(row(p, 'Messages payants')).toBe('12 sur 150')
  })

  it('a cycle without a Pass shows no balance of paid messages', () => {
    const p = pass({ state: 'FREE', price: 5000, paid_at: null, amount: null, reference: null, messages: { used: 0, quota: 150, level: 'OK' } })
    expect(row(p, 'Messages payants')).toBe('Aucun, ce cycle n\'a pas de Pass')
    expect(row(p, 'À payer pour l\'activer')).toBe('5 000 XAF')
  })
})
