import type { DeletionBlocker, NotificationSettings, UserSort } from '@/services/api/users.api'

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
  SESSIONS_REVOKE_ALL: 'Tous les appareils déconnectés',
  LOGIN_NUMBER_RESTORE: 'Ancien numéro de connexion rétabli',
  USER_DELETE: 'Compte supprimé à la demande',
  PHONE_QUARANTINE_RELEASE: 'Quarantaine d\'un numéro levée',
  USER_PHONE_REVEAL: 'Numéro complet affiché',
  USER_SEARCH: 'Recherche par numéro',
  SMS_SEARCH: 'Recherche de SMS par numéro',
  USER_SUSPEND: 'Compte suspendu',
  USER_UNSUSPEND: 'Suspension levée',
  ADMIN_ROLE_SET: 'Rôle d\'administrateur accordé',
  ADMIN_ROLE_REVOKE: 'Accès à l\'administration retiré',
  GROUP_FOUNDER_SET: 'Statut fondateur modifié',
  GROUP_RESTORE: 'Groupe restauré',
  GROUP_DELETE: 'Groupe supprimé (créé par erreur)',
  GROUP_EXPENSES_VIEW: 'Dépenses d\'un groupe consultées',
  GROUP_SETTLEMENTS_VIEW: 'Règlements d\'un groupe consultés',
  GROUP_CYCLE_DETAIL_VIEW: 'Détail par membre d\'un cycle consulté',
  GROUP_JOURNAL_VIEW: 'Journal d\'un groupe consulté',
  GROUP_BUREAU_VIEW: 'Tableau de bord du bureau consulté',
  USER_RECAP_VIEW: 'Bilan de l\'année d\'un membre consulté',
  USER_MESSAGES_VIEW: 'Messages d\'un compte consultés',
  DATA_EXPORT: 'Export CSV',
  YEAR_RECAP_RESEND: 'Bilan de l\'année renvoyé',
  FEE_GRID_PUBLISH: 'Grille de frais publiée',
  REFUND_RESOLVE: 'Remboursement traité',
}

/** Readable name of an audit action, the raw code when it is not known yet. */
export function auditActionLabel(action: string): string {
  return AUDIT_LABELS[action] ?? action
}

/** Every known audit action as a filter choice, sorted by its French label. */
export const AUDIT_ACTION_OPTIONS: ReadonlyArray<{ value: string, label: string }> = Object.entries(AUDIT_LABELS)
  .map(([value, label]) => ({ value, label }))
  .sort((a, b) => a.label.localeCompare(b.label, 'fr'))

/** French name of what an audit line is about. */
export const AUDIT_TARGET_LABELS: Record<string, string> = {
  User: 'Utilisateur',
  Group: 'Groupe',
  TransactionPayment: 'Paiement',
  Voucher: 'Code promo',
  FeeGrid: 'Grille de frais',
  RefundTask: 'Remboursement',
  SmsMessage: 'SMS',
}

export function auditTargetLabel(type: string): string {
  return AUDIT_TARGET_LABELS[type] ?? type
}

/** How an admin reads in the audit filter: their name, or "Sans nom" and the start of their id. */
export function auditAdminLabel(admin: { id: string, name: string | null }): string {
  return admin.name?.trim() || `Sans nom • ${shortId(admin.id)}`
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

const BLOCKER_TEXTS: Record<DeletionBlocker['type'], string> = {
  SPLIT_BALANCE: 'Solde non nul',
  TONTINE_CYCLE: 'Membre d\'un cycle en cours',
  TONTINE_TREASURER: 'Trésorier d\'un cycle en cours',
  TONTINE_MONEY_IN_HAND: 'Argent de la tontine encore en main',
  TONTINE_DEBT: 'Dette de tontine non réglée',
  TONTINE_FINE: 'Amende due',
  PAYMENT_TO_CONFIRM: 'Paiement reçu à confirmer',
}

/**
 * What keeps an account from being deleted, one line: "Solde non nul • Coloc • 1 500 XAF".
 * Amounts follow the API: negative when the person owes.
 */
export function deletionBlockerText(b: DeletionBlocker, money: (amount: number, currency: string) => string): string {
  const parts = [BLOCKER_TEXTS[b.type] ?? b.type]
  if (b.group_name)
    parts.push(b.group_name)
  if (b.amount !== undefined && b.currency)
    parts.push(money(b.amount, b.currency))
  return parts.join(' • ')
}

/** The blockers a 409 of the deletion carries, or an empty list for any other error. */
export function deletionBlockersOf(details: unknown): DeletionBlocker[] {
  const blockers = (details as { blockers?: unknown } | null | undefined)?.blockers
  return Array.isArray(blockers) ? blockers as DeletionBlocker[] : []
}

/**
 * A full international number typed by an admin, as E.164: spaces, dots, dashes and parentheses
 * dropped, 00 read as +. Null when it is not one (the API refuses the same).
 */
export function normalisePhoneInput(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, '')
  const e164 = cleaned.startsWith('00') ? `+${cleaned.slice(2)}` : cleaned
  return /^\+\d{8,15}$/.test(e164) ? e164 : null
}

const FAMILY_LABELS: Record<string, string> = {
  REMINDERS: 'Rappels',
  NEW_EXPENSES: 'Nouvelles dépenses',
  GROUP_LIFE: 'Vie du groupe',
}

/** "22:00 à 07:00 (Africa/Douala)", or "Désactivées". */
export function quietHoursLabel(s: NotificationSettings): string {
  return s.quiet_hours
    ? `${s.quiet_hours_start} à ${s.quiet_hours_end} (${s.time_zone})`
    : 'Désactivées'
}

/** The families muted, readable ("Rappels, Vie du groupe"), or "Aucune". */
export function mutedFamiliesLabel(s: NotificationSettings): string {
  return s.muted_families.length
    ? s.muted_families.map(f => FAMILY_LABELS[f] ?? f).join(', ')
    : 'Aucune'
}
