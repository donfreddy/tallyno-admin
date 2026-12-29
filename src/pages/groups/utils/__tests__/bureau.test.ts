import { describe, expect, it } from 'vitest'

import type { BureauDashboard, BureauMember, BureauRound, BureauSummary } from '@/services/api/groups.api'

import { collectedPercent, comparedLine, confirmationDelay, handoverLabel, owedDays, owedSince, paidAheadLine, pendingWait, problemsLine, punctualityLine, remindersLine, roundDay, summaryLine } from '../bureau'

function member(over: Partial<BureauMember>): BureauMember {
  return { member_id: 'm', name: 'Awa', due: 3, on_time: 3, late: 0, missed: 0, follow_up: false, ...over }
}

function round(expected: number, collected: number): BureauRound {
  return { round_id: 'r', meeting: 1, beneficiary_name: 'Awa', due_date: null, status: 'OPEN', expected, collected }
}

describe('punctualityLine', () => {
  it('says only what happened', () => {
    expect(punctualityLine(member({}))).toBe('3 sur 3 à l\'heure')
    expect(punctualityLine(member({ on_time: 1, late: 1, missed: 1 })))
      .toBe('1 sur 3 à l\'heure • 1 en retard • 1 non payé')
    expect(punctualityLine(member({ on_time: 1, missed: 2 })))
      .toBe('1 sur 3 à l\'heure • 2 non payés')
  })
})

describe('collectedPercent', () => {
  it('never reads full before it is', () => {
    expect(collectedPercent(round(30000, 29900))).toBe(99)
    expect(collectedPercent(round(30000, 30000))).toBe(100)
    expect(collectedPercent(round(30000, 40000))).toBe(100)
    expect(collectedPercent(round(0, 0))).toBe(0)
  })
})

describe('confirmationDelay', () => {
  it('in hours, then in days', () => {
    expect(confirmationDelay(0.4)).toBe('moins d\'une heure')
    expect(confirmationDelay(5.5)).toBe('6 h')
    expect(confirmationDelay(36)).toBe('1,5 j')
  })
})

describe('problemsLine', () => {
  it('only what went wrong', () => {
    expect(problemsLine(member({ on_time: 1, late: 2, missed: 1 }))).toBe('2 en retard • 1 non payé')
  })
})

describe('roundDay', () => {
  it('the day in Douala, not in the browser', () => {
    // Midnight in Douala is 23:00 UTC the day before.
    expect(roundDay('2026-12-25T23:00:00Z')).toBe(roundDay('2026-12-26T12:00:00Z'))
  })
})

function summary(over: Partial<BureauSummary> = {}): BureauSummary {
  return { expected: 200000, collected: 170000, due: 18, on_time: 14, late: 3, missed: 1, ...over }
}

function board(over: Partial<BureauDashboard>): BureauDashboard {
  return { cycle_number: 2, collection_type: 'MAMBO', members: [], rounds: [], methods: null, avg_confirmation_hours: null, ...over }
}

describe('summaryLine', () => {
  it('the cycle in one line', () => {
    expect(summaryLine(summary())).toBe('85 % collecté • 14 paiements sur 18 à l\'heure')
    expect(summaryLine(summary({ due: 0, on_time: 0, collected: 0 }))).toBe('0 % collecté')
    expect(summaryLine(summary({ due: 2, on_time: 1 }))).toBe('85 % collecté • 1 paiement sur 2 à l\'heure')
  })
})

describe('comparedLine', () => {
  it('against the cycle before, in points', () => {
    const before = { ...summary({ on_time: 12 }), cycle_number: 1 }
    expect(comparedLine(board({ summary: summary(), previous: before }))).toBe('Ponctualité : 11 points de mieux qu\'au cycle 1')
    expect(comparedLine(board({ summary: summary({ on_time: 12 }), previous: { ...summary(), cycle_number: 1 } })))
      .toBe('Ponctualité : 11 points de moins qu\'au cycle 1')
    expect(comparedLine(board({ summary: summary(), previous: { ...summary(), cycle_number: 1 } })))
      .toBe('Ponctualité : comme au cycle 1')
  })

  it('says nothing without a cycle to compare, or before anything is due', () => {
    expect(comparedLine(board({ summary: summary(), previous: null }))).toBeNull()
    expect(comparedLine(board({ summary: summary({ due: 0 }), previous: { ...summary(), cycle_number: 1 } }))).toBeNull()
    expect(comparedLine(board({}))).toBeNull()
  })
})

describe('owedDays', () => {
  const now = new Date('2026-12-27T12:00:00Z')

  it('whole days on the Douala calendar', () => {
    // 15 December in Douala starts at 23:00 UTC the day before.
    expect(owedDays(member({ owed: 10000, owed_since: '2026-12-14T23:00:00Z' }), now)).toBe(12)
    expect(owedDays(member({ owed: 10000, owed_since: '2026-12-27T08:00:00Z' }), now)).toBe(0)
  })

  it('said as in the app', () => {
    expect(owedSince(member({ owed: 10000, owed_since: '2026-12-14T23:00:00Z' }), now)).toBe('depuis 12 jours')
    expect(owedSince(member({ owed: 10000, owed_since: '2026-12-26T08:00:00Z' }), now)).toBe('depuis 1 jour')
    expect(owedSince(member({ owed: 10000, owed_since: '2026-12-27T08:00:00Z' }), now)).toBe('depuis aujourd\'hui')
    expect(owedSince(member({}), now)).toBeNull()
  })

  it('nothing owed, nothing said', () => {
    expect(owedDays(member({}), now)).toBeNull()
    expect(owedDays(member({ owed: 0, owed_since: '2026-12-14T23:00:00Z' }), now)).toBeNull()
    expect(owedDays(member({ owed: 10000, owed_since: null }), now)).toBeNull()
  })
})

describe('handoverLabel', () => {
  it('given, to give once every share is in, else nothing', () => {
    expect(handoverLabel({ ...round(30000, 30000), handed_over: true })).toBe('Pot donné')
    expect(handoverLabel({ ...round(30000, 30000), handed_over: false })).toBe('Pot à donner')
    expect(handoverLabel({ ...round(30000, 20000), handed_over: false })).toBeNull()
    // Members pay the beneficiary themselves, or an API that does not say.
    expect(handoverLabel({ ...round(30000, 30000), handed_over: null })).toBeNull()
    expect(handoverLabel(round(30000, 30000))).toBeNull()
  })
})

describe('pendingWait', () => {
  const now = new Date('2026-12-27T12:00:00Z')

  it('in hours, then in whole days', () => {
    expect(pendingWait(null, now)).toBeNull()
    expect(pendingWait('2026-12-27T11:40:00Z', now)).toBe('moins d\'une heure')
    expect(pendingWait('2026-12-27T07:00:00Z', now)).toBe('5 h')
    expect(pendingWait('2026-12-25T10:00:00Z', now)).toBe('2 j')
  })
})

describe('remindersLine', () => {
  it('counts reminders a payment followed, not payments', () => {
    expect(remindersLine(8, 5)).toBe('8 • dont 5 suivis d\'un paiement sous 48 h')
    expect(remindersLine(3, 1)).toBe('3 • dont 1 suivi d\'un paiement sous 48 h')
    expect(remindersLine(2, 0)).toBe('2 • aucun n\'a été suivi d\'un paiement sous 48 h')
  })

  it('says who paid into the next meeting ahead of it, and how much', () => {
    expect(paidAheadLine(undefined)).toBeNull()
    expect(paidAheadLine([])).toBeNull()
    expect(paidAheadLine([{ name: 'A.', amount: 10000 }])).toBe('1 a déjà payé : A. • 10\u202F000 XAF')
    expect(paidAheadLine([{ name: 'A.', amount: 10000 }, { name: 'B.', amount: 5000 }], 'XOF'))
      .toBe('2 ont déjà payé : A., B. • 15\u202F000 XOF')
  })
})
