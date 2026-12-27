import { describe, expect, it } from 'vitest'

import type { InboxItem } from '@/services/api/inbox.api'

import { inboxItemLink } from '../links'

const item = (extra: Partial<InboxItem> = {}): InboxItem => ({ id: 'x1', label: 'Awa', detail: null, ...extra })

describe('inboxItemLink', () => {
  it('opens the payment and refund lists', () => {
    expect(inboxItemLink('pending_payments', item())).toBe('/payments')
    expect(inboxItemLink('refunds_to_do', item())).toBe('/refunds')
  })

  it('opens the subscriber', () => {
    expect(inboxItemLink('grace_period_subscriptions', item({ user_id: 'u1' }))).toBe('/users/u1')
    expect(inboxItemLink('grace_period_subscriptions', item())).toBe('/users')
  })

  it('opens the messages of the person a failed SMS was for', () => {
    expect(inboxItemLink('failed_sms_24h', item({ user_id: 'u1' }))).toBe('/users/u1?tab=messages')
  })

  it('falls back to the failed SMS when the number had no account', () => {
    expect(inboxItemLink('failed_sms_24h', item({ user_id: null }))).toBe('/sms?status=FAILED')
    expect(inboxItemLink('failed_sms_24h', item())).toBe('/sms?status=FAILED')
  })

  it('opens the messages of the person a failed notification was for', () => {
    expect(inboxItemLink('failed_notifications_24h', item({ user_id: 'u2' }))).toBe('/users/u2?tab=messages')
    expect(inboxItemLink('failed_notifications_24h', item())).toBe('/sms?tab=notifications&status=FAILED')
  })

  it('opens the cycles of a late tontine', () => {
    expect(inboxItemLink('late_tontines', item({ group_id: 'g1' }))).toBe('/groups/g1?tab=cycles')
    expect(inboxItemLink('late_tontines', item())).toBe('/groups?type=TONTINE')
  })
})
