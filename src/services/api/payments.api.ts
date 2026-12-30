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
  /** Only the payments of this user (user detail page). */
  user_id?: string
  /** One payment only: the inbox opens the list on the payment it shows. */
  id?: string
  /** Upper bound of created_at: an export freezes it so arrivals do not shift its pages. */
  to?: string
  /** Page 1 of a CSV export: the API journals the export. */
  export?: 'true'
  page: number
  page_size: number
}

export interface PaymentsPage {
  items: AdminPayment[]
  pagination: PaginationMeta | undefined
}

/** Answer of POST /admin/payments/:id/confirm|fail. */
export interface SettleResult {
  id: string
  status: PaymentStatus
  /** False when this call changed nothing (already settled, or another admin is on it). */
  changed: boolean
  /** The payment succeeded but the Pass was already active: money is owed back to the user. */
  needs_refund?: boolean
  /** Reopened payment whose referral credit had been released: the credit is free to spend again. */
  credit_not_consumed?: boolean
}

const PAYMENTS_KEY = ['admin', 'payments'] as const

export async function fetchPayments(query: PaymentsQuery): Promise<PaymentsPage> {
  const { data, meta } = await http.get<AdminPayment[]>('/admin/payments', query)
  return { items: data, pagination: meta?.pagination }
}

export function usePaymentsQuery(params: MaybeRefOrGetter<PaymentsQuery>) {
  return useQuery({
    queryKey: computed(() => [...PAYMENTS_KEY, toValue(params)]),
    queryFn: () => fetchPayments(toValue(params)),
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
      return (await http.post<SettleResult>(`/admin/payments/${id}/${outcome}`, undefined, headers)).data
    },
    // Also on error: a 409 means the row is stale, refresh it.
    onSettled: () => client.invalidateQueries({ queryKey: PAYMENTS_KEY }),
  })
}
