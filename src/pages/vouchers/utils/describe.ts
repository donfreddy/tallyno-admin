import type { Voucher } from '@/services/api/vouchers.api'

import { formatAmount } from '@/utils/format'

import { TARGETS } from '../validators/voucher.validator'

export function describeDiscount(v: Pick<Voucher, 'discount_type' | 'discount_value' | 'max_discount_amount'>): string {
  if (v.discount_type === 'first_month_free') {
    return 'Premier mois offert'
  }
  if (v.discount_type === 'fixed') {
    return formatAmount(v.discount_value)
  }
  const cap = v.max_discount_amount ? `, plafond ${formatAmount(v.max_discount_amount)}` : ''
  return `${v.discount_value} %${cap}`
}

export function targetLabel(target: Voucher['target']): string {
  return TARGETS.find(t => t.value === target)?.label ?? target
}

export function isExpired(expiresAt: string | null, now = new Date()): boolean {
  return expiresAt !== null && new Date(expiresAt).getTime() < now.getTime()
}
