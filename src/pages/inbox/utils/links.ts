import type { InboxCategoryKey, InboxItem } from '@/services/api/inbox.api'

import { notificationTypeLabel } from '@/pages/sms/utils/labels'

/**
 * Where a row of « À traiter » leads: the element itself when the admin can act on it. A pending
 * payment opens the payments list filtered on it (it may sit on any page). A failed SMS or
 * notification opens the person's messages; a failed SMS to a number that had no account then (a
 * ghost invite) falls back to the failed SMS list. A late tontine or an absent bureau opens its
 * group's cycles.
 */
export function inboxItemLink(key: InboxCategoryKey, item: InboxItem): string {
  switch (key) {
    case 'pending_payments':
      return `/payments?id=${encodeURIComponent(item.id)}`
    case 'refunds_to_do':
      return '/refunds'
    case 'grace_period_subscriptions':
      return item.user_id ? `/users/${item.user_id}` : '/users'
    case 'failed_sms_24h':
      return item.user_id ? `/users/${item.user_id}?tab=messages` : '/sms?status=FAILED'
    case 'failed_notifications_24h':
      return item.user_id ? `/users/${item.user_id}?tab=messages` : '/sms?tab=notifications&status=FAILED'
    case 'late_tontines':
    case 'absent_bureaus':
      return item.group_id ? `/groups/${item.group_id}?tab=cycles` : '/groups?type=TONTINE'
  }
}

/**
 * The title of a row: the French label the API built, and for a failed notification what it was
 * about (« Push • Rappel de tour »), read from the code the API sends beside it.
 */
export function inboxItemTitle(key: InboxCategoryKey, item: InboxItem): string {
  if (key === 'failed_notifications_24h' && item.notification_type) {
    return `${item.label} • ${notificationTypeLabel(item.notification_type)}`
  }
  return item.label
}
