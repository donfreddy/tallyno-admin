import { describe, expect, it } from 'vitest'

import { describeDiscount, isExpired } from '../../utils/describe'
import { expiryToIso, parseNullableInt, toCreatePayload, voucherDefaults, voucherFormSchema } from '../voucher.validator'

const valid = { ...voucherDefaults, code: 'fondateurs25', discount_value: 25 }

describe('voucherFormSchema', () => {
  it('accepts the defaults with a code', () => {
    expect(voucherFormSchema.safeParse(valid).success).toBe(true)
  })

  it.each([
    ['a', 'too short'],
    ['x'.repeat(33), 'too long'],
    ['PROMO 25', 'space'],
    ['PROMO%', 'symbol'],
  ])('rejects code %s (%s)', (code) => {
    expect(voucherFormSchema.safeParse({ ...valid, code }).success).toBe(false)
  })

  it('rejects a percentage above 100 or below 1', () => {
    expect(voucherFormSchema.safeParse({ ...valid, discount_value: 101 }).success).toBe(false)
    expect(voucherFormSchema.safeParse({ ...valid, discount_value: 0 }).success).toBe(false)
    expect(voucherFormSchema.safeParse({ ...valid, discount_value: 100 }).success).toBe(true)
  })

  it('rejects a fixed discount of zero but allows first_month_free with value 0', () => {
    expect(voucherFormSchema.safeParse({ ...valid, discount_type: 'fixed', discount_value: 0 }).success).toBe(false)
    expect(voucherFormSchema.safeParse({ ...valid, discount_type: 'first_month_free', discount_value: 0 }).success).toBe(true)
  })

  it('rejects an expiry date in the past but accepts today and later', () => {
    const today = new Date().toISOString().slice(0, 10)
    expect(voucherFormSchema.safeParse({ ...valid, expires_at: '2020-01-01' }).success).toBe(false)
    expect(voucherFormSchema.safeParse({ ...valid, expires_at: today }).success).toBe(true)
    expect(voucherFormSchema.safeParse({ ...valid, expires_at: '2999-01-01' }).success).toBe(true)
  })

  it('rejects non-integer and sub-minimum limits', () => {
    expect(voucherFormSchema.safeParse({ ...valid, max_uses: 0 }).success).toBe(false)
    expect(voucherFormSchema.safeParse({ ...valid, max_per_user: 1.5 }).success).toBe(false)
  })

  it('allows a single use per person, the most the API counts', () => {
    expect(voucherFormSchema.safeParse({ ...valid, max_per_user: 1 }).success).toBe(true)
    expect(voucherFormSchema.safeParse({ ...valid, max_per_user: 2 }).success).toBe(false)
  })
})

describe('toCreatePayload', () => {
  it('uppercases and trims the code', () => {
    expect(toCreatePayload({ ...valid, code: '  fondateurs25 ' }).code).toBe('FONDATEURS25')
  })

  it('clears values the API would ignore', () => {
    const payload = toCreatePayload({
      ...valid,
      discount_type: 'first_month_free',
      discount_value: 40,
      max_discount_amount: 1000,
      recurring: false,
      recurring_months: 3,
    })
    expect(payload.discount_value).toBe(0)
    expect(payload.max_discount_amount).toBeNull()
    expect(payload.recurring_months).toBeNull()
  })

  it('keeps the cap for a percentage and recurring months when recurring', () => {
    const payload = toCreatePayload({ ...valid, max_discount_amount: 1000, recurring: true, recurring_months: 3 })
    expect(payload.max_discount_amount).toBe(1000)
    expect(payload.recurring_months).toBe(3)
  })

  it('turns a picked day into the end of that day in UTC', () => {
    expect(toCreatePayload({ ...valid, expires_at: '2026-12-31' }).expires_at).toBe('2026-12-31T23:59:59.000Z')
    expect(expiryToIso(null)).toBeNull()
  })
})

describe('parseNullableInt', () => {
  it('maps empty to null and numbers to numbers', () => {
    expect(parseNullableInt('')).toBeNull()
    expect(parseNullableInt('  ')).toBeNull()
    expect(parseNullableInt('42')).toBe(42)
  })

  it('maps garbage to null so the schema can report it', () => {
    expect(parseNullableInt('abc')).toBeNull()
  })
})

describe('describeDiscount and isExpired', () => {
  it('describes each discount type', () => {
    expect(describeDiscount({ discount_type: 'first_month_free', discount_value: 0, max_discount_amount: null })).toBe('Premier mois offert')
    expect(describeDiscount({ discount_type: 'percentage', discount_value: 25, max_discount_amount: null })).toBe('25 %')
    expect(describeDiscount({ discount_type: 'percentage', discount_value: 25, max_discount_amount: 1000 }).replace(/[\u202F\xA0]/g, ' ')).toBe('25 %, plafond 1 000 XAF')
  })

  it('treats null as never expiring and compares with the clock otherwise', () => {
    const now = new Date('2026-11-18T00:00:00Z')
    expect(isExpired(null, now)).toBe(false)
    expect(isExpired('2026-11-17T23:59:59Z', now)).toBe(true)
    expect(isExpired('2026-11-19T00:00:00Z', now)).toBe(false)
  })
})
