import type { CreateVoucherBody } from '@/services/api/vouchers.api'

import { z } from '@/lib/zod'

export const COUNTRIES = ['CM', 'CI', 'SN', 'GA', 'GH', 'NG'] as const

export const DISCOUNT_TYPES = [
  { value: 'percentage', label: 'Pourcentage' },
  { value: 'fixed', label: 'Montant fixe' },
  { value: 'first_month_free', label: 'Premier mois offert' },
] as const

export const TARGETS = [
  { value: 'subscription', label: 'Abonnement' },
  { value: 'pact', label: 'Pass du cycle' },
  { value: 'total', label: 'Tout paiement' },
] as const

const nullableInt = (min: number) => z.number().int().min(min).nullable()

export const voucherFormSchema = z.object({
  code: z.string().trim().min(2, 'Au moins 2 caractères').max(32, '32 caractères maximum').regex(/^[\w-]+$/, 'Lettres, chiffres, tiret et tiret bas uniquement'),
  discount_type: z.enum(['percentage', 'fixed', 'first_month_free']),
  discount_value: z.number().int().min(0, 'Valeur négative impossible'),
  target: z.enum(['subscription', 'pact', 'total']),
  max_discount_amount: nullableInt(0),
  max_uses: nullableInt(1),
  // The API counts one redemption per person and voucher, no more.
  max_per_user: z.number().int().min(1, 'Au moins 1').max(1, 'Une seule utilisation par personne pour l\'instant'),
  min_amount: nullableInt(0),
  countries: z.array(z.enum(COUNTRIES)),
  new_users_only: z.boolean(),
  expires_at: z.string().nullable(),
  recurring: z.boolean(),
  recurring_months: nullableInt(1),
}).superRefine((v, ctx) => {
  if (v.discount_type === 'percentage' && (v.discount_value < 1 || v.discount_value > 100)) {
    ctx.addIssue({ code: 'custom', path: ['discount_value'], message: 'Entre 1 et 100 %' })
  }
  // yyyy-mm-dd strings compare correctly as text. Today is still valid (expires at its end).
  if (v.expires_at && v.expires_at < new Date().toISOString().slice(0, 10)) {
    ctx.addIssue({ code: 'custom', path: ['expires_at'], message: 'La date d\'expiration est passée' })
  }
  if (v.discount_type === 'fixed' && v.discount_value < 1) {
    ctx.addIssue({ code: 'custom', path: ['discount_value'], message: 'Montant supérieur à 0' })
  }
})

export type VoucherFormValues = z.infer<typeof voucherFormSchema>

export const voucherDefaults: VoucherFormValues = {
  code: '',
  discount_type: 'percentage',
  discount_value: 10,
  target: 'pact',
  max_discount_amount: null,
  max_uses: null,
  max_per_user: 1,
  min_amount: null,
  countries: [],
  new_users_only: false,
  expires_at: null,
  recurring: false,
  recurring_months: null,
}

/** "" becomes null, anything else a number (NaN becomes null so the schema reports it). */
export function parseNullableInt(raw: string): number | null {
  if (raw.trim() === '') {
    return null
  }
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

/** A picked day (yyyy-mm-dd) expires at the end of that day, UTC. */
export function expiryToIso(day: string | null): string | null {
  return day ? `${day}T23:59:59.000Z` : null
}

/** Normalises the form into the API body: values the API ignores are cleared, not left stale. */
export function toCreatePayload(values: VoucherFormValues): CreateVoucherBody {
  return {
    code: values.code.trim().toUpperCase(),
    discount_type: values.discount_type,
    discount_value: values.discount_type === 'first_month_free' ? 0 : values.discount_value,
    target: values.target,
    max_discount_amount: values.discount_type === 'percentage' ? values.max_discount_amount : null,
    max_uses: values.max_uses,
    max_per_user: values.max_per_user,
    min_amount: values.min_amount,
    countries: values.countries,
    new_users_only: values.new_users_only,
    expires_at: expiryToIso(values.expires_at),
    recurring: values.recurring,
    recurring_months: values.recurring ? values.recurring_months : null,
  }
}
