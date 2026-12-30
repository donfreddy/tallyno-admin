import { useQuery } from '@tanstack/vue-query'

import { http } from '../http'

export type InboxCategoryKey
  = | 'pending_payments'
    | 'refunds_to_do'
    | 'grace_period_subscriptions'
    | 'failed_sms_24h'
    | 'failed_notifications_24h'
    | 'late_tontines'
    | 'absent_bureaus'

export interface InboxItem {
  id: string
  label: string
  detail: string | null
  created_at?: string
  grace_period_ends_at?: string
  /** The account to open: a failed SMS has none when its number had no account then. */
  user_id?: string | null
  /** Late tontine or absent bureau: the group to open; the due date of the oldest late round. */
  group_id?: string
  due_date?: string
  /** Absent bureau: the last Douala day one of its members opened the app, null when never seen. */
  last_seen_day?: string | null
  /** The codes behind the French label: subscription plan, SMS purpose, delivery channel. */
  plan_type?: string
  purpose?: string
  channel?: string
  /** Failed delivery: what the notification was about. */
  notification_type?: string | null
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
