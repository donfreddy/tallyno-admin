import { describe, expect, it } from 'vitest'

import type { BureauMember, BureauRound } from '@/services/api/groups.api'

import { collectedPercent, confirmationDelay, problemsLine, punctualityLine, roundDay } from '../bureau'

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
