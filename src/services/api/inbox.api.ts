import { useQuery } from '@tanstack/vue-query'

import { http } from '../http'

export type InboxCategoryKey
  = | 'pending_payments'
    | 'refunds_to_do'
    | 'grace_period_subscriptions'
    | 'failed_sms_24h'
    | 'failed_notifications_24h'
    | 'late_tontines'

export interface InboxItem {
  id: string
  label: string
  detail: string | null
  created_at?: string
  grace_period_ends_at?: string
  /** The account to open: a failed SMS has none when its number had no account then. */
  user_id?: string | null
  /** Late tontine: the group to open, and the due date of its oldest late round. */
  group_id?: string
  due_date?: string
}

export interface InboxCategory {
  key: InboxCategoryKey
  count: number
  items: InboxItem[]
}

export interface Inbox {
  generated_at: string
  total: number
  categories: InboxCategory[]
}

export function useInboxQuery() {
  return useQuery({
    queryKey: ['admin', 'inbox'],
    queryFn: async () => (await http.get<Inbox>('/admin/inbox')).data,
    // The sidebar badge reads it too: keep it fresh without a manual refresh.
    refetchInterval: 60_000,
    staleTime: 30_000,
  })
}
