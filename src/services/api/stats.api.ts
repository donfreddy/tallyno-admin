import type { MaybeRefOrGetter } from 'vue'

import { useQuery } from '@tanstack/vue-query'

import { http } from '../http'

export type PeriodDays = 7 | 30 | 90
export type CountryCode = 'CM' | 'CI' | 'SN' | 'GA' | 'GH' | 'NG'

export interface StatsParams {
  period_days: PeriodDays
  country?: CountryCode
}

export interface PeriodPair {
  current: number
  /** The API only sends it where a previous period can really be computed. */
  previous?: number
}

export interface MoneyByCurrency {
  currency: string
  amount: number
  count?: number
}

export interface Overview {
  period_days: PeriodDays
  country: CountryCode | null
  generated_at: string
  pricing_enforced: boolean
  new_users: PeriodPair
  groups_created: PeriodPair
  active_users: PeriodPair
  active_groups: PeriodPair
  active_tontine_cycles: PeriodPair
  pending_payments: number
  revenue: MoneyByCurrency[]
}

export type TimeseriesMetric = 'signups' | 'groups_created' | 'rounds_opened' | 'rounds_settled'

export interface Timeseries {
  metric: TimeseriesMetric
  period_days: PeriodDays
  interval: 'day'
  points: { date: string, value: number }[]
}

export interface Funnel {
  period_days: PeriodDays
  cohort_size: number
  steps: { key: string, count: number }[]
}

export interface TontineHealth {
  period_days: PeriodDays
  rounds_settled_on_time: number
  rounds_settled_with_default: number
  open_rounds: number
  fines_due: number
  active_debts: { currency: string, count: number, amount: number }[]
  tracked_volume: { currency: string, amount: number }[]
}

export interface MessagesStats {
  period_days: PeriodDays
  sent: number
  failed: number
  pending: number
  segments: number
  by_purpose: { purpose: string, count: number }[]
}

export type DeletionReason = 'NO_LONGER_USED' | 'GROUPS_FINISHED' | 'TOO_COMPLICATED' | 'MISSING_FEATURE' | 'PRIVACY_CONCERN' | 'OTHER'

/** Why people deleted their account: the optional answer of the app, every reason listed, zero included. */
export interface DeletionReasons {
  period_days: PeriodDays
  deleted_accounts: number
  /** Deletions that gave a reason: the rest skipped the question. */
  answered: number
  by_reason: { reason: DeletionReason, count: number }[]
}

/** Dashboard numbers move slowly, the API caches them 60 s: 1 minute here avoids refetching on every tab switch. */
const STALE_MS = 60_000

function useStats<T>(name: string, path: string, params: MaybeRefOrGetter<object>) {
  return useQuery({
    queryKey: computed(() => ['admin', 'stats', name, toValue(params)]),
    queryFn: async () => (await http.get<T>(path, toValue(params) as Record<string, unknown>)).data,
    staleTime: STALE_MS,
  })
}

export function useOverviewQuery(params: MaybeRefOrGetter<StatsParams>) {
  return useStats<Overview>('overview', '/admin/stats/overview', params)
}

export function useTimeseriesQuery(params: MaybeRefOrGetter<StatsParams & { metric: TimeseriesMetric }>) {
  return useStats<Timeseries>('timeseries', '/admin/stats/timeseries', params)
}

export function useFunnelQuery(params: MaybeRefOrGetter<StatsParams>) {
  return useStats<Funnel>('funnel', '/admin/stats/funnel', params)
}

export function useTontineHealthQuery(params: MaybeRefOrGetter<StatsParams>) {
  return useStats<TontineHealth>('tontine-health', '/admin/stats/tontine-health', params)
}

export function useMessagesStatsQuery(params: MaybeRefOrGetter<Pick<StatsParams, 'period_days'>>) {
  return useStats<MessagesStats>('messages', '/admin/stats/messages', params)
}

export function useDeletionReasonsQuery(params: MaybeRefOrGetter<Pick<StatsParams, 'period_days'>>) {
  return useStats<DeletionReasons>('deletion-reasons', '/admin/stats/deletion-reasons', params)
}
