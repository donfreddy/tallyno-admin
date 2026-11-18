/**
 * Permission keys of the admin API (the API owns the role matrix and sends the list of
 * permissions of the signed-in admin in GET /admin/me). The front only checks keys: it never
 * guesses what a role may do.
 */
export const ADMIN_PERMISSIONS = [
  'dashboard.read',
  'inbox.read',
  'users.read',
  'users.reveal',
  'users.revoke_session',
  'users.suspend',
  'groups.read',
  'groups.sensitive',
  'groups.write',
  'payments.read',
  'payments.write',
  'vouchers.read',
  'vouchers.write',
  'referral.read',
  'comms.read',
  'fees.read',
  'fees.write',
  'platform.read',
  'audit.read',
  'admins.manage',
] as const

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number]

export type AdminRole = 'SUPER_ADMIN' | 'SUPPORT' | 'FINANCE'

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  SUPER_ADMIN: 'Super administrateur',
  SUPPORT: 'Support',
  FINANCE: 'Finance',
}

export const ADMIN_ROLE_HINTS: Record<AdminRole, string> = {
  SUPER_ADMIN: 'Tout, y compris les administrateurs, la suspension de comptes, le journal et la plateforme.',
  SUPPORT: 'Utilisateurs, groupes (y compris le détail sensible), SMS, affichage du numéro et déconnexion d\'appareils.',
  FINANCE: 'Paiements, codes promo, parrainage, grille de frais et statut fondateur des groupes.',
}
