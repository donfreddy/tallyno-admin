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
  'users.restore_login',
  'users.delete',
  'phones.release',
  'groups.read',
  'groups.sensitive',
  'groups.write',
  'payments.read',
  'payments.write',
  'vouchers.read',
  'vouchers.write',
  'referral.read',
  'comms.read',
  'comms.send',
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
  SUPER_ADMIN: 'Tout, y compris les administrateurs, la suspension et la suppression de comptes, le retour à l\'ancien numéro de connexion, la quarantaine des numéros, le journal et la plateforme.',
  SUPPORT: 'Utilisateurs, groupes (y compris le détail sensible), SMS, affichage du numéro et déconnexion d\'appareils.',
  FINANCE: 'Paiements, codes promo, parrainage, grille de frais et statut fondateur des groupes.',
}

export const PERMISSION_LABELS: Record<AdminPermission, string> = {
  'dashboard.read': 'Voir le tableau de bord',
  'inbox.read': 'Voir la boîte « À traiter »',
  'users.read': 'Consulter les utilisateurs',
  'users.reveal': 'Afficher un numéro complet',
  'users.revoke_session': 'Déconnecter un appareil',
  'users.suspend': 'Suspendre un compte',
  'users.restore_login': 'Rétablir l\'ancien numéro de connexion',
  'users.delete': 'Supprimer un compte à la demande',
  'phones.release': 'Lever la quarantaine d\'un numéro',
  'groups.read': 'Consulter les groupes',
  'groups.sensitive': 'Lire le détail sensible d\'un groupe',
  'groups.write': 'Modifier le statut fondateur',
  'payments.read': 'Consulter les paiements et remboursements',
  'payments.write': 'Confirmer, refuser, rouvrir un paiement, traiter un remboursement',
  'vouchers.read': 'Consulter les codes promo',
  'vouchers.write': 'Gérer les codes promo',
  'referral.read': 'Consulter le parrainage',
  'comms.read': 'Consulter les SMS et notifications',
  'comms.send': 'Renvoyer une notification à un membre',
  'fees.read': 'Consulter la grille de frais',
  'fees.write': 'Publier une grille de frais',
  'platform.read': 'Voir les réglages de la plateforme',
  'audit.read': 'Lire le journal d\'audit',
  'admins.manage': 'Gérer les administrateurs',
}
