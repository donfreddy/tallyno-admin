import { describe, expect, it } from 'vitest'

import { describeSchedule, paidShare } from '../labels'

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
