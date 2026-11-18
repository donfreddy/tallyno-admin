import type { MaybeRefOrGetter } from 'vue'

import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import { ADMIN_REASON_HEADER, toHeaderValue } from '@/utils/admin-reason'

import type { CountryCode } from './stats.api'

import { http } from '../http'

export type FeeOperator = 'ORANGE' | 'MTN' | 'WAVE' | 'EXPRESS_UNION'
export type FeeType = 'FIXED' | 'PERCENTAGE'

export interface FeeBracket {
  id?: string
  min_amount: number
  max_amount: number | null
  fee_type: FeeType
  /** FIXED: amount in the smallest currency unit. PERCENTAGE: basis points (150 = 1.50 %). */
  fee_value: number
}

/** The rows of one (country, operator, effective_at): a rate card. */
export interface FeeGridSet {
  country: CountryCode
  operator: FeeOperator
  effective_at: string
  expired_at: string | null
  is_active: boolean
  brackets: FeeBracket[]
}

export interface FeeGridsQuery {
  country?: CountryCode
  operator?: FeeOperator
  include_history?: boolean
}

export interface PublishFeeGridBody {
  country: CountryCode
  operator: FeeOperator
  effective_at: string
  brackets: Omit<FeeBracket, 'id'>[]
}

const FEES_KEY = ['admin', 'fee-grids'] as const

export function useFeeGridsQuery(params: MaybeRefOrGetter<FeeGridsQuery>) {
  return useQuery({
    queryKey: computed(() => [...FEES_KEY, toValue(params)]),
    queryFn: async () => (await http.get<{ items: FeeGridSet[] } | FeeGridSet[]>('/admin/fee-grids', toValue(params))).data,
    select: data => (Array.isArray(data) ? data : data.items),
  })
}

export function usePublishFeeGrid() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ body, reason }: { body: PublishFeeGridBody, reason?: string }) =>
      (await http.post<FeeGridSet>('/admin/fee-grids', body, reason ? { [ADMIN_REASON_HEADER]: toHeaderValue(reason) } : undefined)).data,
    onSuccess: () => client.invalidateQueries({ queryKey: FEES_KEY }),
  })
}
