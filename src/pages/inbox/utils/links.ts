import type { InboxCategoryKey, InboxItem } from '@/services/api/inbox.api'

/**
 * Where a row of « À traiter » leads: the element itself when the admin can act on it. A failed
 * SMS or notification opens the person's messages; a failed SMS to a number that had no account
 * then (a ghost invite) falls back to the failed SMS list. A late tontine opens its group's cycles.
 */
export function inboxItemLink(key: InboxCategoryKey, item: InboxItem): string {
  switch (key) {
    case 'pending_payments':
      return '/payments'
    case 'refunds_to_do':
      return '/refunds'
    case 'grace_period_subscriptions':
      return item.user_id ? `/users/${item.user_id}` : '/users'
    case 'failed_sms_24h':
      return item.user_id ? `/users/${item.user_id}?tab=messages` : '/sms?status=FAILED'
    case 'failed_notifications_24h':
      return item.user_id ? `/users/${item.user_id}?tab=messages` : '/sms?tab=notifications&status=FAILED'
    case 'late_tontines':
      return item.group_id ? `/groups/${item.group_id}?tab=cycles` : '/groups?type=TONTINE'
  }
}
