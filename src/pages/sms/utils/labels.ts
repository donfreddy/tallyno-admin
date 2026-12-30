import type { DeliveryStatus, NotificationChannel, SmsPurpose, SmsStatus } from '@/services/api/comms.api'

export const SMS_STATUS_LABELS: Record<SmsStatus, string> = {
  PENDING: 'En attente',
  SENT: 'Envoyé',
  FAILED: 'Échec',
}

export const PURPOSE_LABELS: Record<SmsPurpose, string> = {
  INVITE: 'Invitation',
  NOTIFICATION: 'Notification',
}

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  PENDING: 'En attente',
  SENT: 'Envoyé',
  DELIVERED: 'Remis',
  FAILED: 'Échec',
}

export const CHANNEL_LABELS: Record<NotificationChannel, string> = {
  IN_APP: 'Dans l\'app',
  PUSH: 'Push',
  SMS: 'SMS',
  WHATSAPP: 'WhatsApp',
  EMAIL: 'E-mail',
}

/**
 * What each notification of the API is about, for the support team. Seen from the admin: "trésorier"
 * marks the copy sent to the treasurer about their own pot, "résumé" a grouped digest.
 */
export const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  TONTINE_ROUND_OPENED: 'Tour ouvert',
  TONTINE_ROUND_OPENED_TREASURER_SELF: 'Tour ouvert (trésorier)',
  TONTINE_ROUND_OPENED_BENEFICIARY: 'Tour ouvert, au bénéficiaire',
  TONTINE_ROUND_OPENED_BENEFICIARY_PAYS: 'Tour ouvert, au bénéficiaire qui cotise',
  TONTINE_ROUND_REMINDER: 'Rappel de tour',
  TONTINE_ROUND_REMINDER_TREASURER_SELF: 'Rappel de tour (trésorier)',
  TONTINE_ROUND_DUE_SOON: 'Échéance dans 2 jours',
  TONTINE_ROUND_DUE_SOON_TREASURER: 'Échéance dans 2 jours, au trésorier',
  TONTINE_ROUND_DUE_SOON_TREASURER_SELF: 'Échéance dans 2 jours (trésorier)',
  TONTINE_ROUND_SETTLED: 'Pot complet',
  TONTINE_CYCLE_STARTED: 'Cycle démarré',
  TONTINE_CYCLE_COMPLETED: 'Cycle terminé',
  TONTINE_DEBT_CREATED: 'Cotisation restée due',
  TONTINE_DEBT_SETTLED: 'Dette de tour réglée',
  TONTINE_TREASURER_ASSIGNED: 'Nommé trésorier',
  TONTINE_TREASURER_UNASSIGNED: 'N\'est plus trésorier',
  TONTINE_TREASURER_CHANGED: 'Changement de trésorier',
  TONTINE_MEMBER_BANNED: 'Exclu de la tontine',
  TONTINE_MEMBER_ADDED: 'Ajouté à la tontine',
  TONTINE_EARLY_OPENING_ON: 'Ouverture anticipée activée',
  TONTINE_EARLY_OPENING_AFTER_PREVIOUS: 'Ouverture anticipée après le tour précédent',
  TONTINE_EARLY_OPENING_OFF: 'Ouverture anticipée coupée',
  TONTINE_SEND_WITH_FEES_ON: 'Envoi avec frais activé',
  TONTINE_SEND_WITH_FEES_OFF: 'Envoi avec frais coupé',
  TONTINE_LATE_FINE_SET: 'Amende de retard fixée',
  TONTINE_LATE_FINE_CLEARED: 'Amende de retard retirée',
  TONTINE_PASS_ACTIVATED: 'Pass du cycle activé',
  TONTINE_PASS_ACTIVATED_UNNAMED: 'Pass du cycle activé',
  TONTINE_PASS_QUOTA_LOW: 'Messages du Pass bientôt épuisés',
  TONTINE_PASS_QUOTA_SPENT: 'Messages du Pass épuisés',
  TONTINE_PASS_TRIAL_ENDING: 'Essai du Pass bientôt fini',
  TONTINE_PASS_TRIAL_ENDED: 'Essai du Pass fini',
  TONTINE_MEETING_TIME_SET: 'Heure de réunion fixée',
  TONTINE_MEETING_TIME_CLEARED: 'Heure de réunion retirée',
  TONTINE_ROUND_SWAP_ASKED: 'Échange de tour proposé',
  TONTINE_ROUND_SWAP_DECLINED: 'Échange de tour refusé',
  TONTINE_ROUND_OFFERED: 'Tour plus tôt proposé à tous',
  TONTINE_ROUND_SWAP_ACCEPTED: 'Échange de tour accepté',
  TONTINE_ROUNDS_SWAPPED: 'Deux tours échangés',
  TONTINE_ROUNDS_REORDERED: 'Calendrier modifié',
  TONTINE_ROUNDS_REORDERED_MOVED: 'Calendrier modifié, son tour déplacé',
  TONTINE_ROUNDS_REORDERED_SAME: 'Calendrier modifié, son tour inchangé',
  PAYMENT_CONFIRMED: 'Paiement confirmé',
  TONTINE_CONTRIBUTION_CONFIRMED: 'Cotisation confirmée',
  MAMBO_CONTRIBUTION_PENDING_CONFIRMATION: 'Cotisation à confirmer (Mambo)',
  MAMBO_CONTRIBUTIONS_TO_CONFIRM: 'Cotisations à confirmer, résumé (Mambo)',
  MAMBO_CONTRIBUTION_CONFIRMED: 'Cotisation confirmée (Mambo)',
  MAMBO_CONTRIBUTION_REJECTED: 'Cotisation non reçue (Mambo)',
  MAMBO_CONTRIBUTION_REJECTED_REASON: 'Cotisation non reçue, avec motif (Mambo)',
  MAMBO_COLLECTION_CANCELLED: 'Collecte annulée (Mambo)',
  MAMBO_CONTRIBUTION_RECORDED: 'Cotisation notée (Mambo)',
  MAMBO_POT_FORWARDED: 'Pot remis (Mambo)',
  MAMBO_POT_RECEIVED: 'Pot reçu (Mambo)',
  MAMBO_POT_RECEIVED_VOUCHED: 'Pot reçu, confirmé par un tiers (Mambo)',
  MAMBO_POT_NOT_RECEIVED: 'Pot non reçu (Mambo)',
  MAMBO_POT_NOT_RECEIVED_HANDED_BY_YOU: 'Pot non reçu, à qui l\'a remis (Mambo)',
  SETTLEMENT_DECLARED: 'Paiement déclaré',
  SETTLEMENT_REJECTED: 'Paiement non reçu',
  REPAYMENT_UNDONE: 'Remboursement annulé',
  SETTLEMENT_CANCELLED: 'Paiement annulé par le payeur',
  EXPENSE_CREATED: 'Dépense ajoutée',
  EXPENSE_ENTERED_FOR_YOU: 'Dépense saisie à sa place',
  EXPENSE_LOCKED: 'Dépense entièrement réglée',
  EXPENSE_UPDATED: 'Dépense modifiée',
  EXPENSE_DELETED: 'Dépense supprimée',
  TONTINE_ROUND_NUDGE: 'Relance de tour',
  TONTINE_ROUND_NUDGE_TREASURER_SELF: 'Relance de tour (trésorier)',
  TONTINE_ROUND_NUDGE_DIRECT: 'Relance de tour (sans trésorier)',
  NUDGE: 'Relance de paiement',
  REFERRAL_CREDIT_EARNED: 'Crédit de parrainage gagné',
  REFERRAL_CREDIT_WELCOME: 'Crédit de bienvenue',
  REFERRAL_BADGE: 'Badge Early Supporter',
  SUBSCRIPTION_RENEWED: 'Abonnement renouvelé',
  SUBSCRIPTION_CREATED: 'Abonnement activé',
  SUBSCRIPTION_STATUS_CHANGED: 'Abonnement modifié',
  ENTITLEMENT_PURCHASED: 'Pack acheté',
  MEMBER_ADDED: 'Ajouté au groupe',
  GROUP_INVITE_JOINED: 'Arrivée par invitation',
  GROUP_DORMANT_REENGAGE: 'Groupe en sommeil',
  TONTINE_DORMANT_REENGAGE: 'Tontine à l\'arrêt',
  LOGIN_NUMBER_CHANGE_PLANNED: 'Changement de numéro prévu',
  LOGIN_NUMBER_CHANGED: 'Numéro de connexion changé',
  PHONE_LINKED: 'Numéro ajouté au compte',
  NEW_SIGN_IN: 'Nouvelle connexion',
  TONTINE_FINE_ISSUED: 'Amende',
  TONTINE_FINE_ISSUED_TREASURER_SELF: 'Amende (trésorier)',
  TONTINE_FINE_ISSUED_LATE: 'Amende de retard',
  TONTINE_FINE_ISSUED_LATE_TREASURER_SELF: 'Amende de retard (trésorier)',
  TONTINE_FINE_DECLARED: 'Amende déclarée payée',
  TONTINE_FINES_TO_CONFIRM: 'Amendes à confirmer, résumé',
  TONTINE_FINE_PAID: 'Amende réglée',
  TONTINE_FINE_REJECTED: 'Amende non confirmée',
  TONTINE_FINE_WAIVED: 'Amende pardonnée',
  TONTINE_FINE_SELF_WAIVED: 'Amende pardonnée à soi-même',
  GHOST_INVITE_SMS_TONTINE: 'Invitation par SMS (tontine)',
  GHOST_INVITE_SMS_SPLIT: 'Invitation par SMS (dépenses)',
  YEAR_RECAP_READY: 'Bilan de l\'année (tontine)',
  YEAR_RECAP_READY_SPLIT: 'Bilan de l\'année (dépenses)',
  GROUP_ARCHIVED: 'Groupe archivé',
  GROUP_DELETED: 'Groupe supprimé',
  GROUP_UNARCHIVED: 'Groupe rouvert',
  GROUP_MEMBER_REMOVED: 'Retiré du groupe',
  GROUP_ADMIN_GRANTED: 'Nommé admin du groupe',
  GROUP_HANDED_OVER: 'Groupe transmis',
  GROUP_INHERITED: 'Groupe hérité',
  TONTINE_OPENING_DEBT_RECORDED: 'Reprise du cahier, dette notée',
  TONTINE_BOOK_GIFT_CORRECTED_GIVE_BACK: 'Cahier corrigé, à rendre',
  TONTINE_BOOK_GIFT_CORRECTED_GIVEN_BACK: 'Cahier corrigé, rendu',
  TONTINE_BOOK_GIFTS_CORRECTED: 'Cahier corrigé',
  TONTINE_FINE_DEDUCTED: 'Amende retenue sur le pot',
  TONTINE_FINE_DEDUCTED_OWED: 'Amende retenue, reste dû',
}

/** Readable name of a notification type; a type added since keeps its code. */
export function notificationTypeLabel(type: string): string {
  return NOTIFICATION_TYPE_LABELS[type] ?? type
}

/** What an SMS carried: « Notification • Rappel de tour », or its purpose alone (an invite). */
export function smsObjectLabel(sms: { purpose: SmsPurpose, notification_type?: string | null }): string {
  const purpose = PURPOSE_LABELS[sms.purpose] ?? sms.purpose
  return sms.notification_type ? `${purpose} • ${notificationTypeLabel(sms.notification_type)}` : purpose
}
