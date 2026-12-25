import type { MaybeRefOrGetter } from 'vue'

import { useMutation, useQuery } from '@tanstack/vue-query'

import { ADMIN_REASON_HEADER, toHeaderValue } from '@/utils/admin-reason'

import { http } from '../http'

/** A member's year, exactly as their app shows it (GET /admin/users/:id/recap). */
export interface AdminYearRecap {
  year: number
  tontines: number
  contributions: number
  on_time: number
  pots: number
  expenses: number
  /** Groups holding the year's shared expenses; absent from an older API. */
  groups?: number
  repayments: number
  /** One line per currency, the most used first. Never summed across currencies. */
  money: { currency: string, contributed: number, received: number, shared_expenses: number }[]
  top_tontine: { group_id: string, name: string, contributions: number } | null
  busiest_month: number | null
  has_activity: boolean
}

export interface RecapStats {
  year: number
  /** Notices created, resends included. */
  told: number
  /** Of those, read in the app. */
  opened: number
  sends_at: string
}

function reasonHeaders(reason: string) {
  return { [ADMIN_REASON_HEADER]: toHeaderValue(reason) }
}

/** Amounts of a member: read behind a reason, kept in memory only, never in the query cache. */
export function useUserRecapRead(userId: MaybeRefOrGetter<string>) {
  return useMutation({
    mutationFn: async ({ reason, year }: { reason: string, year?: number }) =>
      (await http.request<AdminYearRecap>(`/admin/users/${toValue(userId)}/recap`, {
        method: 'GET',
        query: year ? { year } : undefined,
        headers: reasonHeaders(reason),
      })).data,
  })
}

/** "Ton année est prête" to this member again (audited, SUPER_ADMIN). */
export function useResendRecap(userId: MaybeRefOrGetter<string>) {
  return useMutation({
    mutationFn: async ({ reason, year }: { reason: string, year?: number }) =>
      (await http.request<{ year: number, sent: boolean }>(`/admin/users/${toValue(userId)}/recap/notify`, {
        method: 'POST',
        query: year ? { year } : undefined,
        headers: reasonHeaders(reason),
      })).data,
  })
}

export function useRecapStatsQuery(year?: MaybeRefOrGetter<number | undefined>) {
  return useQuery({
    queryKey: computed(() => ['admin', 'stats', 'recap', toValue(year) ?? null]),
    queryFn: async () => {
      const y = toValue(year)
      return (await http.get<RecapStats>('/admin/stats/recap', y ? { year: y } : undefined)).data
    },
  })
}

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

/** "mars" for 3. */
export function monthName(month: number): string {
  return MONTHS[Math.min(Math.max(month, 1), 12) - 1]
}
