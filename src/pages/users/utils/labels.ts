import type { UserSort } from '@/services/api/users.api'

const AUDIT_LABELS: Record<string, string> = {
  ADMIN_SIGN_IN: 'Connexion à l\'administration',
  PAYMENT_CONFIRM: 'Paiement confirmé',
  PAYMENT_FAIL: 'Paiement marqué en échec',
  PAYMENT_REOPEN: 'Paiement rouvert',
  PAYMENT_CONFIRM_ERROR: 'Erreur pendant un règlement',
  VOUCHER_CREATE: 'Code promo créé',
  VOUCHER_UPDATE: 'Code promo modifié',
  VOUCHER_DELETE: 'Code promo supprimé',
  SESSION_REVOKE: 'Appareil déconnecté',
  USER_PHONE_REVEAL: 'Numéro complet affiché',
}

/** Readable name of an audit action, the raw code when it is not known yet. */
export function auditActionLabel(action: string): string {
  return AUDIT_LABELS[action] ?? action
}

export const SORT_OPTIONS: { value: UserSort, label: string }[] = [
  { value: 'created_at:desc', label: 'Inscription, récents d\'abord' },
  { value: 'created_at:asc', label: 'Inscription, anciens d\'abord' },
  { value: 'last_seen:desc', label: 'Dernière activité' },
]

/** First characters of an id, enough to tell two admins apart in a table. */
export function shortId(id: string): string {
  return id.slice(0, 8)
}

export function displayName(user: { name: string | null, deleted_at: string | null }): string {
  if (user.deleted_at) {
    return 'Compte supprimé'
  }
  return user.name?.trim() || 'Sans nom'
}

const MEMBER_ROLES: Record<string, string> = { PRESIDENT: 'Président', TREASURER: 'Trésorier', MEMBER: 'Membre' }
const MEMBER_STATUSES: Record<string, string> = { ACTIVE: 'Actif', BANNED: 'Banni', LEFT: 'Parti' }

export function tontineRoleLabel(role: string | null): string {
  return role ? (MEMBER_ROLES[role] ?? role) : ''
}

export function tontineStatusLabel(status: string | null): string {
  return status ? (MEMBER_STATUSES[status] ?? status) : ''
}
