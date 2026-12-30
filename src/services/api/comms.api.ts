import type { MaybeRefOrGetter } from 'vue'

import { keepPreviousData, useQuery } from '@tanstack/vue-query'

import { ADMIN_REASON_HEADER, toHeaderValue } from '@/utils/admin-reason'

import type { PaginationMeta } from '../types/response.type'
import type { PeriodDays } from './stats.api'

import { http } from '../http'

export type SmsStatus = 'PENDING' | 'SENT' | 'FAILED'
export type SmsPurpose = 'INVITE' | 'NOTIFICATION'
export type DeliveryStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'FAILED'
export type NotificationChannel = 'IN_APP' | 'PUSH' | 'SMS' | 'WHATSAPP' | 'EMAIL'

export interface SmsItem {
  id: string
  to_masked: string
  purpose: SmsPurpose
  status: SmsStatus
  provider: string
  segments: number
  error_message: string | null
  requested_by: { id: string, name: string | null } | null
  group_id: string | null
  /** What a notification SMS was about (a security SMS too); null for an invite. */
  notification_type?: string | null
  created_at: string
}

export interface SmsQuery {
  status?: SmsStatus
  purpose?: SmsPurpose
  /** One whole number in E.164; the API audits the search (with its reason). */
  phone?: string
  /** The numbers of one account, each only while it was theirs. Not with `phone`. */
  user_id?: string
  /** YYYY-MM-DD, both days included. */
  from?: string
  to?: string
  page: number
  page_size: number
}

export interface TopRequester {
  user_id: string
  name: string | null
  count: number
  segments: number
}

export interface DeliveryItem {
  id: string
  notification_id: string
  notification_type: string
  channel: NotificationChannel
  status: DeliveryStatus
  error_message: string | null
  fallback_from: NotificationChannel | null
  attempted_at: string
}

export interface DeliveriesQuery {
  status?: DeliveryStatus
  channel?: NotificationChannel
  user_id?: string
  /** YYYY-MM-DD, both days included. */
  from?: string
  to?: string
  page: number
  page_size: number
}

export interface Paged<T> {
  items: T[]
  pagination: PaginationMeta | undefined
}

/**
 * The SMS log. `reason` goes in the audit header: a search by number is recorded with it (never
 * the digits). It is not part of the cache key, so a new reason for the same number reuses the
 * cached page while the refetch records the new search.
 */
export function useSmsQuery(params: MaybeRefOrGetter<SmsQuery>, reason?: MaybeRefOrGetter<string | undefined>) {
  return useQuery({
    queryKey: computed(() => ['admin', 'sms', toValue(params)]),
    queryFn: async (): Promise<Paged<SmsItem>> => {
      const why = toValue(reason)
      const { data, meta } = await http.request<SmsItem[]>('/admin/sms', {
        method: 'GET',
        query: toValue(params),
        headers: why ? { [ADMIN_REASON_HEADER]: toHeaderValue(why) } : undefined,
      })
      return { items: data, pagination: meta?.pagination }
    },
    placeholderData: keepPreviousData,
  })
}

export function useTopRequestersQuery(period: MaybeRefOrGetter<PeriodDays>) {
  return useQuery({
    queryKey: computed(() => ['admin', 'sms', 'top-requesters', toValue(period)]),
    queryFn: async () =>
      (await http.get<{ items: TopRequester[] }>('/admin/sms/top-requesters', { period_days: toValue(period) })).data.items,
  })
}

export function useDeliveriesQuery(params: MaybeRefOrGetter<DeliveriesQuery>) {
  return useQuery({
    queryKey: computed(() => ['admin', 'deliveries', toValue(params)]),
    queryFn: async (): Promise<Paged<DeliveryItem>> => {
      const { data, meta } = await http.get<DeliveryItem[]>('/admin/notifications/deliveries', toValue(params))
      return { items: data, pagination: meta?.pagination }
    },
    placeholderData: keepPreviousData,
  })
}
