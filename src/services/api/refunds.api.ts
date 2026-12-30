import type { MaybeRefOrGetter } from 'vue'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import { ADMIN_REASON_HEADER, toHeaderValue } from '@/utils/admin-reason'

import type { PaginationMeta } from '../types/response.type'

import { http } from '../http'

export type RefundStatus = 'OPEN' | 'REFUNDED' | 'WAIVED'

/** Money Tallyno must give back (for example a Pass paid twice). Tallyno holds no funds: the refund is made by hand on Mobile Money and recorded here. */
export interface RefundItem {
  id: string
  payment_id: string
  created_at: string
  user_id: string
  user_name: string | null
  user_phone_masked: string | null
  amount: number
  currency: string
  provider_ref: string | null
  reason: 'DUPLICATE_PASS' | 'PAID_AFTER_EXPIRY' | 'OTHER'
  status: RefundStatus
  resolved_at: string | null
  resolved_by: { id: string, name: string | null } | null
  resolution_ref: string | null
}

export interface RefundsQuery {
  status: RefundStatus
  /** Page 1 of a CSV export: the API journals the export. */
  export?: 'true'
  page: number
  page_size: number
}

export interface RefundsPage {
  items: RefundItem[]
  pagination: PaginationMeta | undefined
}

const REFUNDS_KEY = ['admin', 'refunds'] as const

export async function fetchRefunds(query: RefundsQuery): Promise<RefundsPage> {
  const { data, meta } = await http.get<RefundItem[]>('/admin/refunds', query)
  return { items: data, pagination: meta?.pagination }
}

export function useRefundsQuery(params: MaybeRefOrGetter<RefundsQuery>) {
  return useQuery({
    queryKey: computed(() => [...REFUNDS_KEY, toValue(params)]),
    queryFn: () => fetchRefunds(toValue(params)),
    placeholderData: keepPreviousData,
    // Another admin may have just handled one: never serve the queue from cache.
    staleTime: 0,
    refetchOnMount: 'always',
  })
}

export function useResolveRefund() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, outcome, reference, reason }: { id: string, outcome: 'REFUNDED' | 'WAIVED', reference?: string, reason: string }) =>
      (await http.post<{ id: string, status: RefundStatus, resolved_at: string }>(
        `/admin/refunds/${id}/resolve`,
        { outcome, ...(reference ? { reference } : {}) },
        { [ADMIN_REASON_HEADER]: toHeaderValue(reason) },
      )).data,
    // Also on error: a 409 means someone else already handled it.
    onSettled: () => Promise.all([
      client.invalidateQueries({ queryKey: REFUNDS_KEY }),
      client.invalidateQueries({ queryKey: ['admin', 'inbox'] }),
    ]),
  })
}
