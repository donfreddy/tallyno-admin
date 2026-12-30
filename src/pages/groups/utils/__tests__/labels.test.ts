import { describe, expect, it } from 'vitest'

import { ApiError } from '@/services/api-client'

import { contractLabel, deleteGroupErrorText, describeContribution, describeCycleRules, describeSchedule, meetingHour, paidShare, potKnown, settlementParties, settlementStatusLabel, swapParties, swapRounds, swapStatus } from '../labels'

describe('describeSchedule', () => {
  it('describes each recurrence kind', () => {
    expect(describeSchedule({ frequency_type: 'WEEKLY', day_of_week: 1, week_order: null, day_of_month: null })).toBe('Chaque lundi')
    expect(describeSchedule({ frequency_type: 'BIWEEKLY', day_of_week: 7, week_order: null, day_of_month: null })).toBe('Un dimanche sur deux')
    expect(describeSchedule({ frequency_type: 'MONTHLY_DATE', day_of_week: null, week_order: null, day_of_month: 5 })).toBe('Mensuel, le 5')
    expect(describeSchedule({ frequency_type: 'MONTHLY_RELATIVE', day_of_week: 7, week_order: 'LAST', day_of_month: null })).toBe('Mensuel, le dernier dimanche')
  })

  it('writes the first of the month 1er and day 31 as the last day, as the server does', () => {
    const monthly = (day: number) => describeSchedule({ frequency_type: 'MONTHLY_DATE', day_of_week: null, week_order: null, day_of_month: day })
    expect(monthly(1)).toBe('Mensuel, le 1er')
    expect(monthly(31)).toBe('Mensuel, le dernier jour')
    expect(monthly(30)).toBe('Mensuel, le 30')
  })

  it('never throws on missing or unknown values', () => {
    expect(describeSchedule({ frequency_type: 'WEEKLY', day_of_week: null, week_order: null, day_of_month: null })).toBe('Chaque jour inconnu')
    expect(describeSchedule({ frequency_type: 'YEARLY', day_of_week: null, week_order: null, day_of_month: null })).toBe('YEARLY')
    expect(describeSchedule({ frequency_type: 'MONTHLY_DATE', day_of_week: null, week_order: null, day_of_month: null })).toBe('Mensuel, le ?')
  })
})

describe('paidShare', () => {
  it('computes a rounded share and handles nobody expected', () => {
    expect(paidShare(10, 12)).toBe(83)
    expect(paidShare(0, 0)).toBeNull()
  })
})

describe('potKnown', () => {
  it('hides the pot of a meeting of the book in a reciprocal cycle only', () => {
    expect(potKnown('RECIPROCAL', 'HELD_BEFORE_TALLYNO')).toBe(false)
    expect(potKnown('RECIPROCAL', 'SETTLED')).toBe(true)
    expect(potKnown('FIXED', 'HELD_BEFORE_TALLYNO')).toBe(true)
    expect(potKnown(undefined, 'HELD_BEFORE_TALLYNO')).toBe(true)
  })
})

describe('describeCycleRules', () => {
  const money = (n: number) => `${n} XAF`

  it('says the defaults of a cycle that sets nothing', () => {
    expect(describeCycleRules({ grace_period_days: 0, late_fine_amount: null, late_fine_delay_days: 0, open_days_before: 0 }, money)).toEqual([
      'Ouverture le jour de l\'échéance',
      'Clôture forcée 7 jours après l\'échéance (par défaut)',
      'Pas d\'amende de retard',
    ])
  })

  it('says each rule a cycle sets, singular and plural', () => {
    expect(describeCycleRules({ grace_period_days: 3, late_fine_amount: 500, late_fine_delay_days: 1, open_days_before: 2 }, money)).toEqual([
      'Ouverture 2 jours avant l\'échéance',
      'Clôture forcée 3 jours après l\'échéance',
      'Amende de retard : 500 XAF, 1 jour après l\'échéance (à minuit, à la fin du lendemain)',
    ])
  })

  it('a fine on the due day falls as it ends, and says so', () => {
    expect(describeCycleRules({ grace_period_days: 1, late_fine_amount: 1000, late_fine_delay_days: 0, open_days_before: 1 }, money)[2])
      .toBe('Amende de retard : 1000 XAF, le jour de l\'échéance (à minuit, à la fin du jour)')
  })

  it('a fine some days after says which day ends', () => {
    expect(describeCycleRules({ grace_period_days: 0, late_fine_amount: 1000, late_fine_delay_days: 3, open_days_before: 0 }, money)[2])
      .toBe('Amende de retard : 1000 XAF, 3 jours après l\'échéance (à minuit, à la fin du 3e jour)')
  })

  it('a fine before the due day, with rounds opening after the previous meeting', () => {
    expect(describeCycleRules({ grace_period_days: 0, late_fine_amount: 1000, late_fine_delay_days: -1, open_days_before: 0, opens_after_previous_round: true }, money)).toEqual([
      'Ouverture dès le lendemain de la réunion précédente',
      'Clôture forcée 7 jours après l\'échéance (par défaut)',
      'Amende de retard : 1000 XAF, avant le jour de l\'échéance (à minuit, au début du jour)',
    ])
  })

  it('says the fee rule only when the réunion asks for it', () => {
    const base = { grace_period_days: 0, late_fine_amount: null, late_fine_delay_days: 0, open_days_before: 0 }
    expect(describeCycleRules({ ...base, send_with_fees: true }, money).at(-1))
      .toBe('Cotisations envoyées avec les frais de retrait, dits par chaque payeur')
    expect(describeCycleRules({ ...base, send_with_fees: false }, money)).toHaveLength(3)
  })
})

describe('the meeting hour (TONTINE.md §32)', () => {
  const money = (n: number) => `${n} XAF`
  const base = { grace_period_days: 0, late_fine_amount: 1000, open_days_before: 1 }

  it('says the hour as the app does, minutes only when set', () => {
    expect(meetingHour('20:00')).toBe('20 h')
    expect(meetingHour('08:30')).toBe('8 h 30')
    expect(meetingHour('00:15')).toBe('0 h 15')
    expect(meetingHour('nope')).toBe('nope')
  })

  it('a cycle with an hour says it first, and the fine falls at it', () => {
    expect(describeCycleRules({ ...base, late_fine_delay_days: 0, meeting_time: '20:00' }, money)).toEqual([
      'Réunion à 20 h',
      'Ouverture 1 jour avant l\'échéance',
      'Clôture forcée 7 jours après l\'échéance (par défaut)',
      'Amende de retard : 1000 XAF, à 20 h le jour de l\'échéance',
    ])
    expect(describeCycleRules({ ...base, late_fine_delay_days: 2, meeting_time: '08:30' }, money).at(-1))
      .toBe('Amende de retard : 1000 XAF, à 8 h 30, 2 jours après l\'échéance')
  })

  it('a stored value that is not an hour reads as none', () => {
    expect(describeCycleRules({ ...base, late_fine_delay_days: 0, meeting_time: '20h' }, money)).toEqual(
      describeCycleRules({ ...base, late_fine_delay_days: 0, meeting_time: null }, money),
    )
  })

  it('-1 ignores the hour, and no hour says nothing', () => {
    expect(describeCycleRules({ ...base, late_fine_delay_days: -1, meeting_time: '20:00' }, money).at(-1))
      .toBe('Amende de retard : 1000 XAF, avant le jour de l\'échéance (à minuit, au début du jour)')
    expect(describeCycleRules({ ...base, late_fine_delay_days: 0, meeting_time: null }, money)).toHaveLength(3)
  })
})

describe('how a cycle meets (TONTINE.md §34)', () => {
  const money = (n: number) => `${n} XAF`
  const base = { grace_period_days: 0, late_fine_amount: null, late_fine_delay_days: 0, open_days_before: 0 }

  it('says it first, in the words of the app', () => {
    expect(describeCycleRules({ ...base, meeting_mode: 'IN_PERSON' }, money)[0]).toBe('Les membres se retrouvent pour cotiser')
    expect(describeCycleRules({ ...base, meeting_mode: 'REMOTE' }, money)[0]).toBe('Tout se passe à distance')
  })

  it('the rules below are worded the same either way: the first line says how it meets', () => {
    expect(describeCycleRules({ ...base, meeting_mode: 'REMOTE', meeting_time: '20:00' }, money).slice(0, 2))
      .toEqual(['Tout se passe à distance', 'Réunion à 20 h'])
    expect(describeCycleRules({ ...base, meeting_mode: 'IN_PERSON', meeting_time: '20:00' }, money).slice(0, 2))
      .toEqual(['Les membres se retrouvent pour cotiser', 'Réunion à 20 h'])
  })

  it('an older API says nothing about it', () => {
    expect(describeCycleRules(base, money)).toHaveLength(3)
    expect(describeCycleRules({ ...base, meeting_time: '20:00' }, money)[0]).toBe('Réunion à 20 h')
  })
})

describe('describeContribution', () => {
  const money = (n: number) => `${n} XAF`

  it('says nothing more for a fixed share, or an API without the mode', () => {
    expect(describeContribution({ cycle_amount: 5000, contribution_mode: 'FIXED', max_contribution: null }, money)).toBeNull()
    expect(describeContribution({ cycle_amount: 5000 }, money)).toBeNull()
  })

  it('says the base, the give-back rule and the cap of a reciprocal cycle', () => {
    expect(describeContribution({ cycle_amount: 5000, contribution_mode: 'RECIPROCAL', max_contribution: 25000 }, money))
      .toBe('Chacun choisit sa cotisation : au moins 5000 XAF, rendue au tour de celui qui a donné, plafond 25000 XAF')
    expect(describeContribution({ cycle_amount: 5000, contribution_mode: 'RECIPROCAL', max_contribution: null }, money))
      .toBe('Chacun choisit sa cotisation : au moins 5000 XAF, rendue au tour de celui qui a donné, sans plafond')
  })
})

describe('settlementStatusLabel', () => {
  it('tells a refused payment from a withdrawn one', () => {
    expect(settlementStatusLabel({ status: 'CANCELLED', refused: true }).label).toBe('Pas reçu')
    expect(settlementStatusLabel({ status: 'CANCELLED', refused: false }).label).toBe('Annulé')
    expect(settlementStatusLabel({ status: 'CANCELLED', refused: false, undone: true }).label).toBe('Saisie annulée')
    // An older API sends no flag.
    expect(settlementStatusLabel({ status: 'CANCELLED' }).label).toBe('Annulé')
    expect(settlementStatusLabel({ status: 'CONFIRMED' }).label).toBe('Confirmé')
  })
})

describe('settlementParties', () => {
  it('reads payer to payee and names a deleted account', () => {
    expect(settlementParties({ payer_label: 'Alice', payee_label: 'Bob' })).toBe('Alice → Bob')
    expect(settlementParties({ payer_label: null, payee_label: 'Bob' })).toBe('Compte supprimé → Bob')
  })
})

describe('contractLabel', () => {
  it('says whether the member signed, and in which language', () => {
    expect(contractLabel({ contract_signed: false, contract_language: null })).toBe('Non signé')
    expect(contractLabel({ contract_signed: true, contract_language: 'fr' })).toBe('Signé (français)')
    expect(contractLabel({ contract_signed: true, contract_language: 'en' })).toBe('Signé (anglais)')
  })
})

describe('swaps', () => {
  const date = (iso: string) => iso.slice(0, 10)

  it('says who swaps with whom, a taker still awaited', () => {
    const now = new Date('2027-01-08T10:00:00.000Z')
    const later = '2027-01-09T10:00:00.000Z'
    const before = '2027-01-07T10:00:00.000Z'
    expect(swapParties({ kind: 'DIRECT', status: 'ACCEPTED', expires_at: later, requester_label: 'Awa', counterpart_label: 'Ben' }, now)).toBe('Awa avec Ben')
    expect(swapParties({ kind: 'OPEN', status: 'PENDING', expires_at: later, requester_label: 'Awa', counterpart_label: null }, now)).toBe('Awa, en attente d\'un preneur')
    expect(swapParties({ kind: 'OPEN', status: 'PENDING', expires_at: before, requester_label: 'Awa', counterpart_label: null }, now)).toBe('Awa, sans preneur')
    expect(swapParties({ kind: 'OPEN', status: 'CANCELLED', expires_at: later, requester_label: 'Awa', counterpart_label: null }, now)).toBe('Awa, sans preneur')
    expect(swapParties({ kind: 'DIRECT', status: 'PENDING', expires_at: later, requester_label: null, counterpart_label: 'Ben' }, now)).toBe('Compte supprimé avec Ben')
  })

  it('says the two dates, or the cap of an offer', () => {
    expect(swapRounds({ from_due_date: '2027-03-05T10:00:00Z', to_due_date: '2027-07-05T10:00:00Z', latest_meeting: null }, date))
      .toBe('2027-03-05 contre 2027-07-05')
    expect(swapRounds({ from_due_date: '2027-03-05T10:00:00Z', to_due_date: null, latest_meeting: 6 }, date))
      .toBe('2027-03-05, pas après le tour 6')
    expect(swapRounds({ from_due_date: '2027-03-05T10:00:00Z', to_due_date: null, latest_meeting: null }, date))
      .toBe('2027-03-05')
  })

  it('reads a pending request past its time as expired', () => {
    const now = new Date('2027-01-08T10:00:00.000Z')
    expect(swapStatus({ status: 'PENDING', expires_at: '2027-01-08T11:00:00.000Z' }, now)).toBe('PENDING')
    expect(swapStatus({ status: 'PENDING', expires_at: '2027-01-08T10:00:00.000Z' }, now)).toBe('EXPIRED')
    expect(swapStatus({ status: 'DECLINED', expires_at: '2027-01-01T10:00:00.000Z' }, now)).toBe('DECLINED')
  })
})

describe('deleteGroupErrorText', () => {
  it('says a group with money keeps its history, not the app\'s advice to archive', () => {
    const conflict = new ApiError(409, 'AdminGroupHasMoneyError', 'Ce groupe a déjà un historique : archive-le plutôt, une fois tout réglé.')
    expect(deleteGroupErrorText(conflict)).toBe('De l\'argent a été enregistré dans ce groupe : il garde son historique, il ne se supprime pas.')
  })

  it('keeps the API sentence for another refusal, and a fallback otherwise', () => {
    expect(deleteGroupErrorText(new ApiError(400, 'AdminReasonRequiredError', 'Indique un motif.'))).toBe('Indique un motif.')
    expect(deleteGroupErrorText(new Error('boom'))).toBe('Suppression impossible.')
  })
})
