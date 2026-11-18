import { describe, expect, it } from 'vitest'

import { auditActionLabel, displayName, shortId, tontineRoleLabel, tontineStatusLabel } from '../labels'

describe('auditActionLabel', () => {
  it('translates known actions and keeps unknown ones visible', () => {
    expect(auditActionLabel('USER_PHONE_REVEAL')).toBe('Numéro complet affiché')
    expect(auditActionLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW')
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
