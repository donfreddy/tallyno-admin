import { describe, expect, it } from 'vitest'

import { AUDIT_ACTION_OPTIONS, auditActionLabel, auditAdminLabel, auditTargetLabel, deletionBlockersOf, deletionBlockerText, displayName, mutedFamiliesLabel, normalisePhoneInput, quietHoursLabel, shortId, tontineRoleLabel, tontineStatusLabel } from '../labels'

/**
 * Every action tallyno-api writes to the admin audit log, copied from
 * AdminAuditAction in src/application/admin/admin-audit.service.ts
 * (30 December 2026). Add the new one here when the API adds an action.
 */
const API_AUDIT_ACTIONS = [
  'ADMIN_SIGN_IN',
  'PAYMENT_CONFIRM',
  'PAYMENT_FAIL',
  'PAYMENT_REOPEN',
  'PAYMENT_CONFIRM_ERROR',
  'VOUCHER_CREATE',
  'VOUCHER_UPDATE',
  'VOUCHER_DELETE',
  'SESSION_REVOKE',
  'SESSIONS_REVOKE_ALL',
  'LOGIN_NUMBER_RESTORE',
  'PHONE_QUARANTINE_RELEASE',
  'USER_DELETE',
  'USER_PHONE_REVEAL',
  'USER_SEARCH',
  'SMS_SEARCH',
  'USER_SUSPEND',
  'USER_UNSUSPEND',
  'ADMIN_ROLE_SET',
  'ADMIN_ROLE_REVOKE',
  'GROUP_FOUNDER_SET',
  'GROUP_RESTORE',
  'GROUP_DELETE',
  'GROUP_EXPENSES_VIEW',
  'GROUP_SETTLEMENTS_VIEW',
  'GROUP_CYCLE_DETAIL_VIEW',
  'GROUP_JOURNAL_VIEW',
  'GROUP_BUREAU_VIEW',
  'USER_RECAP_VIEW',
  'USER_MESSAGES_VIEW',
  'DATA_EXPORT',
  'YEAR_RECAP_RESEND',
  'FEE_GRID_PUBLISH',
  'REFUND_RESOLVE',
]

describe('auditActionLabel', () => {
  it('has a French label for every action of the API', () => {
    const missing = API_AUDIT_ACTIONS.filter(a => auditActionLabel(a) === a)
    expect(missing).toEqual([])
    expect(auditActionLabel('GROUP_RESTORE')).toBe('Groupe restauré')
  })

  it('translates known actions and keeps unknown ones visible', () => {
    expect(auditActionLabel('USER_PHONE_REVEAL')).toBe('Numéro complet affiché')
    expect(auditActionLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW')
    expect(auditActionLabel('USER_DELETE')).toBe('Compte supprimé à la demande')
    expect(auditActionLabel('SESSIONS_REVOKE_ALL')).toBe('Tous les appareils déconnectés')
    expect(auditActionLabel('PHONE_QUARANTINE_RELEASE')).toBe('Quarantaine d\'un numéro levée')
    expect(auditActionLabel('GROUP_SETTLEMENTS_VIEW')).toBe('Règlements d\'un groupe consultés')
  })
})

describe('displayName', () => {
  it('hides anonymised accounts and names the nameless', () => {
    expect(displayName({ name: null, deleted_at: '2026-11-01T00:00:00Z' })).toBe('Compte supprimé')
    expect(displayName({ name: '  ', deleted_at: null })).toBe('Sans nom')
    expect(displayName({ name: ' Jean ', deleted_at: null })).toBe('Jean')
  })
})

describe('shortId and tontine labels', () => {
  it('shortens ids and labels roles and statuses', () => {
    expect(shortId('123e4567-e89b-12d3-a456-426614174000')).toBe('123e4567')
    expect(tontineRoleLabel('TREASURER')).toBe('Trésorier')
    expect(tontineRoleLabel(null)).toBe('')
    expect(tontineStatusLabel('BANNED')).toBe('Banni')
  })
})

describe('deletion blockers', () => {
  const money = (n: number, c: string) => `${n} ${c}`

  it('says each blocker with its group and amount when there is one', () => {
    expect(deletionBlockerText({ type: 'SPLIT_BALANCE', group_name: 'Coloc', amount: -1500, currency: 'XAF' }, money))
      .toBe('Solde non nul • Coloc • -1500 XAF')
    expect(deletionBlockerText({ type: 'TONTINE_TREASURER', group_name: 'Njangi' }, money)).toBe('Trésorier d\'un cycle en cours • Njangi')
    expect(deletionBlockerText({ type: 'TONTINE_MONEY_IN_HAND', group_name: 'Njangi' }, money)).toBe('Argent de la tontine encore en main • Njangi')
    expect(deletionBlockerText({ type: 'PAYMENT_TO_CONFIRM' }, money)).toBe('Paiement reçu à confirmer')
  })

  it('reads the blockers of a 409 and nothing from any other error', () => {
    expect(deletionBlockersOf({ blockers: [{ type: 'TONTINE_FINE' }] })).toEqual([{ type: 'TONTINE_FINE' }])
    expect(deletionBlockersOf(undefined)).toEqual([])
    expect(deletionBlockersOf({ blockers: 'nope' })).toEqual([])
    expect(deletionBlockersOf(null)).toEqual([])
  })
})

describe('normalisePhoneInput', () => {
  it('reads the formats an admin types, as the API does', () => {
    expect(normalisePhoneInput('+237 690 00 00 01')).toBe('+237690000001')
    expect(normalisePhoneInput('00237-690.00.00.01')).toBe('+237690000001')
    expect(normalisePhoneInput('(+237) 690000001')).toBe('+237690000001')
  })

  it('refuses a local or broken number', () => {
    expect(normalisePhoneInput('690000001')).toBeNull()
    expect(normalisePhoneInput('+2376')).toBeNull()
    expect(normalisePhoneInput('+237abc000001')).toBeNull()
    expect(normalisePhoneInput('')).toBeNull()
  })
})

describe('notification settings', () => {
  const settings = {
    quiet_hours: true,
    quiet_hours_start: '22:00',
    quiet_hours_end: '07:00',
    time_zone: 'Africa/Douala',
    muted_families: [] as string[],
  }

  it('quiet hours with the phone zone, or off', () => {
    expect(quietHoursLabel(settings)).toBe('22:00 à 07:00 (Africa/Douala)')
    expect(quietHoursLabel({ ...settings, quiet_hours: false })).toBe('Désactivées')
  })

  it('the muted families in words, a new one as its code', () => {
    expect(mutedFamiliesLabel(settings)).toBe('Aucune')
    expect(mutedFamiliesLabel({ ...settings, muted_families: ['REMINDERS', 'GROUP_LIFE', 'PROMOS'] }))
      .toBe('Rappels, Vie du groupe, PROMOS')
  })
})

describe('audit filters', () => {
  it('offers every API action once, sorted by its French label', () => {
    expect(AUDIT_ACTION_OPTIONS.map(o => o.value).sort()).toEqual([...API_AUDIT_ACTIONS].sort())
    const labels = AUDIT_ACTION_OPTIONS.map(o => o.label)
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, 'fr')))
  })

  it('names target types in French and keeps an unknown one', () => {
    expect(auditTargetLabel('TransactionPayment')).toBe('Paiement')
    expect(auditTargetLabel('Voucher')).toBe('Code promo')
    expect(auditTargetLabel('RefundTask')).toBe('Remboursement')
    expect(auditTargetLabel('SmsMessage')).toBe('SMS')
    expect(auditTargetLabel('Other')).toBe('Other')
  })

  it('shows an unnamed admin by the start of their id', () => {
    expect(auditAdminLabel({ id: 'a1b2c3d4-0000-4000-8000-000000000000', name: 'Awa' })).toBe('Awa')
    expect(auditAdminLabel({ id: 'a1b2c3d4-0000-4000-8000-000000000000', name: null })).toBe('Sans nom • a1b2c3d4')
    expect(auditAdminLabel({ id: 'a1b2c3d4-0000-4000-8000-000000000000', name: '  ' })).toBe('Sans nom • a1b2c3d4')
  })
})
