import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import { http } from '../http'

export type DiscountType = 'percentage' | 'fixed' | 'first_month_free'
export type VoucherTarget = 'subscription' | 'pact' | 'total'

/** Shape returned by GET /admin/vouchers (snake_case on the wire). */
export interface Voucher {
  id: string
  code: string
  discount_type: DiscountType
  discount_value: number
  target: VoucherTarget
  max_discount_amount: number | null
  max_uses: number | null
  max_per_user: number
  min_amount: number | null
  countries: string[]
  new_users_only: boolean
  expires_at: string | null
  recurring: boolean
  recurring_months: number | null
  is_active: boolean
  /** Redemptions recorded for this code. */
  used_count?: number
  created_at: string
  updated_at: string
}

/** Body of POST /admin/vouchers. */
export interface CreateVoucherBody {
  code: string
  discount_type: DiscountType
  discount_value: number
  target: VoucherTarget
  max_discount_amount: number | null
  max_uses: number | null
  max_per_user: number
  min_amount: number | null
  countries: string[]
  new_users_only: boolean
  expires_at: string | null
  recurring: boolean
  recurring_months: number | null
}

/** Body of PATCH /admin/vouchers/:id. The API accepts only these fields. */
export interface UpdateVoucherBody {
  is_active?: boolean
  max_uses?: number | null
  max_per_user?: number
  expires_at?: string | null
}

export interface VoucherPreview {
  discount_amount: number
  final_amount: number
  discount_percent: number
}

const VOUCHERS_KEY = ['admin', 'vouchers'] as const

export function useVouchersQuery() {
  return useQuery({
    queryKey: VOUCHERS_KEY,
    queryFn: async () => (await http.get<Voucher[]>('/admin/vouchers')).data,
  })
}

export function useCreateVoucher() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreateVoucherBody) => (await http.post<Voucher>('/admin/vouchers', body)).data,
    onSuccess: () => client.invalidateQueries({ queryKey: VOUCHERS_KEY }),
  })
}

export function useUpdateVoucher() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, body }: { id: string, body: UpdateVoucherBody }) => {
      await http.patch<void>(`/admin/vouchers/${id}`, body)
    },
    onSuccess: () => client.invalidateQueries({ queryKey: VOUCHERS_KEY }),
  })
}

export function useDeleteVoucher() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await http.delete<void>(`/admin/vouchers/${id}`)
    },
    onSuccess: () => client.invalidateQueries({ queryKey: VOUCHERS_KEY }),
  })
}

/**
 * Asks the API what a code would give on `amount`. The API evaluates it for the
 * calling admin, so per-user limits and "new users only" apply to the admin's own number.
 */
export function usePreviewVoucher() {
  return useMutation({
    mutationFn: async ({ code, amount }: { code: string, amount: number }) =>
      (await http.request<VoucherPreview>('/admin/vouchers/preview', {
        method: 'POST',
        query: { amount },
        body: { code },
      })).data,
  })
}
