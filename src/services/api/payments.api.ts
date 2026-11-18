import type { MaybeRefOrGetter } from 'vue'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import { ADMIN_REASON_HEADER, toHeaderValue } from '@/utils/admin-reason'

import type { PaginationMeta } from '../types/response.type'

import { http } from '../http'

export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED'
export type PaymentKind = 'SUBSCRIPTION' | 'TONTINE_PACT' | 'COLLECT_PACT'

/**
 * Item of GET /admin/payments. The phone is masked by the API: the list never
 * carries a full number.
 */
export interface AdminPayment {
  id: string
  created_at: string
  user_id: string
  user_name: string | null
  user_phone_masked: string
  kind: PaymentKind
  scope_id: string | null
  duration: string
  amount: number
  currency: string
  country_code: string | null
  status: PaymentStatus
  provider_ref: string | null
  voucher_code: string | null
  discount_amount: number | null
  credit_amount: number | null
}

export interface PaymentsQuery {
  status?: PaymentStatus
  page: number
  page_size: number
}

export interface PaymentsPage {
  items: AdminPayment[]
  pagination: PaginationMeta | undefined
}

const PAYMENTS_KEY = ['admin', 'payments'] as const

export function usePaymentsQuery(params: MaybeRefOrGetter<PaymentsQuery>) {
  return useQuery({
    queryKey: computed(() => [...PAYMENTS_KEY, toValue(params)]),
    queryFn: async (): Promise<PaymentsPage> => {
      const query = toValue(params)
      const { data, meta } = await http.get<AdminPayment[]>('/admin/payments', query)
      return { items: data, pagination: meta?.pagination }
    },
    placeholderData: keepPreviousData,
    // A payment can be settled by the webhook or another admin at any time: never trust a cached queue.
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

/** Confirm or fail a pending payment: runs the same pipeline as the MoMo webhook, provider "manual". */
export function useResolvePayment() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, outcome, reason }: { id: string, outcome: 'confirm' | 'fail', reason?: string }) => {
      // Reopening a failed or expired payment needs a reason: it is stored in the audit log.
      const headers = reason ? { [ADMIN_REASON_HEADER]: toHeaderValue(reason) } : undefined
      await http.post<void>(`/admin/payments/${id}/${outcome}`, undefined, headers)
    },
    // Also on error: a 409 means the row is stale, refresh it.
    onSettled: () => client.invalidateQueries({ queryKey: PAYMENTS_KEY }),
  })
}
