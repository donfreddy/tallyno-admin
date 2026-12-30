import { describe, expect, it } from 'vitest'

import type { InboxItem } from '@/services/api/inbox.api'

import { inboxItemLink, inboxItemTitle } from '../links'

const item = (extra: Partial<InboxItem> = {}): InboxItem => ({ id: 'x1', label: 'Awa', detail: null, ...extra })

describe('inboxItemLink', () => {
  it('opens the payments list on the payment itself, the refund list', () => {
    expect(inboxItemLink('pending_payments', item({ id: 'p1' }))).toBe('/payments?id=p1')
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

  it('opens the cycles of a group whose bureau is away', () => {
    expect(inboxItemLink('absent_bureaus', item({ group_id: 'g2' }))).toBe('/groups/g2?tab=cycles')
    expect(inboxItemLink('absent_bureaus', item())).toBe('/groups?type=TONTINE')
  })
})

describe('inboxItemTitle', () => {
  it('adds what a failed notification was about', () => {
    expect(
      inboxItemTitle('failed_notifications_24h', item({ label: 'Push', notification_type: 'TONTINE_ROUND_REMINDER' })),
    ).toMatch(/^Push • (?!TONTINE_ROUND_REMINDER$)/)
  })

  it('shows an unknown type by its code, and the label alone otherwise', () => {
    expect(inboxItemTitle('failed_notifications_24h', item({ label: 'Push', notification_type: 'NEW_THING' }))).toBe('Push • NEW_THING')
    expect(inboxItemTitle('failed_notifications_24h', item({ label: 'Push', notification_type: null }))).toBe('Push')
    expect(inboxItemTitle('failed_sms_24h', item({ label: 'Invitation', notification_type: 'X' }))).toBe('Invitation')
  })
})
