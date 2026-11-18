import type { MaybeRefOrGetter } from 'vue'

import { keepPreviousData, useQuery } from '@tanstack/vue-query'

import type { PaginationMeta } from '../types/response.type'
import type { PeriodDays } from './stats.api'

import { http } from '../http'

export interface ReferralActivation {
  id: string
  referee: { id: string, name: string | null } | null
  referrer: { id: string, name: string | null } | null
  group_id: string
  activated_at: string
  credits_granted_at: string | null
}

export interface ReferralStats {
  period_days: PeriodDays
  referred_signups: number
  activations: number
  credits: { granted_amount: number, consumed_amount: number, currency: string }
}

export function useReferralActivationsQuery(params: MaybeRefOrGetter<{ page: number, page_size: number }>) {
  return useQuery({
    queryKey: computed(() => ['admin', 'referral', 'activations', toValue(params)]),
    queryFn: async () => {
      const { data, meta } = await http.get<ReferralActivation[]>('/admin/referral/activations', toValue(params))
      return { items: data, pagination: meta?.pagination as PaginationMeta | undefined }
    },
    placeholderData: keepPreviousData,
  })
}

export function useReferralStatsQuery(period: MaybeRefOrGetter<PeriodDays>) {
  return useQuery({
    queryKey: computed(() => ['admin', 'referral', 'stats', toValue(period)]),
    queryFn: async () => (await http.get<ReferralStats>('/admin/referral/stats', { period_days: toValue(period) })).data,
    staleTime: 60_000,
  })
}
