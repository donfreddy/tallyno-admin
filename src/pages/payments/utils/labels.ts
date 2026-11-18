import type { AdminPayment, PaymentKind, PaymentStatus } from '@/services/api/payments.api'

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
