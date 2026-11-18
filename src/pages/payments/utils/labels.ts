import type { AdminPayment, PaymentKind, PaymentStatus, SettleResult } from '@/services/api/payments.api'

type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline'

export const STATUS_LABELS: Record<PaymentStatus, { label: string, variant: BadgeVariant }> = {
  PENDING: { label: 'En attente', variant: 'secondary' },
  SUCCEEDED: { label: 'Réussi', variant: 'default' },
  FAILED: { label: 'Échec', variant: 'destructive' },
  EXPIRED: { label: 'Expiré', variant: 'outline' },
}

const KIND_LABELS: Record<PaymentKind, string> = {
  SUBSCRIPTION: 'Abonnement',
  TONTINE_PACT: 'Pass tontine',
  COLLECT_PACT: 'Pass collecte',
}

const DURATION_LABELS: Record<string, string> = {
  MONTH_1: '1 mois',
  MONTH_3: '3 mois',
  MONTH_6: '6 mois',
  MONTH_12: '12 mois',
  ONE_TIME: 'Ponctuel',
}

export function describePayment(p: Pick<AdminPayment, 'kind' | 'duration'>): string {
  const kind = KIND_LABELS[p.kind] ?? p.kind
  // A Pass is bought once per cycle: its duration column carries no meaning for the admin.
  return p.kind === 'SUBSCRIPTION' ? `${kind}, ${DURATION_LABELS[p.duration] ?? p.duration}` : kind
}

export interface SettleNotice {
  type: 'success' | 'info' | 'warning'
  message: string
}

/** What to tell the admin after a confirm or fail call, from the API's answer. */
export function describeSettleResult(result: SettleResult | undefined, outcome: 'confirm' | 'fail'): SettleNotice[] {
  if (!result) {
    return [{ type: 'success', message: outcome === 'confirm' ? 'Paiement confirmé.' : 'Paiement marqué en échec.' }]
  }
  if (!result.changed) {
    return [{
      type: 'info',
      message: result.status === 'PENDING'
        ? 'Ce paiement est en cours de traitement par un autre administrateur. Rafraîchissez dans un instant.'
        : `Ce paiement était déjà « ${STATUS_LABELS[result.status].label.toLowerCase()} », rien n'a changé.`,
    }]
  }
  const notices: SettleNotice[] = [{
    type: 'success',
    message: outcome === 'confirm' ? 'Paiement confirmé.' : 'Paiement marqué en échec.',
  }]
  if (result.needs_refund) {
    notices.push({ type: 'warning', message: 'Le Pass était déjà actif : cet utilisateur a payé deux fois, un remboursement lui est dû.' })
  }
  if (result.credit_not_consumed) {
    notices.push({ type: 'warning', message: 'Ce paiement n\'a pas consommé son crédit de parrainage (libéré lors de l\'échec). Vérifiez ce qu\'il est devenu avant de rassurer l\'utilisateur.' })
  }
  return notices
}
