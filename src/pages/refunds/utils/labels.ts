import type { RefundItem, RefundStatus } from '@/services/api/refunds.api'
import type { CsvCell } from '@/utils/csv'

import { csvDoualaTime } from '@/utils/csv'

export const REASON_LABELS: Record<RefundItem['reason'], string> = {
  DUPLICATE_PASS: 'Pass payé deux fois',
  PAID_AFTER_EXPIRY: 'Payé après expiration',
  OTHER: 'Autre',
}

export const REFUND_STATUS_LABELS: Record<RefundStatus, string> = {
  OPEN: 'À rembourser',
  REFUNDED: 'Remboursé',
  WAIVED: 'Abandonné',
}

/** One CSV line per refund. The phone stays masked, as in the list. */
export function refundsCsv(items: readonly RefundItem[]): { header: string[], rows: CsvCell[][] } {
  return {
    header: ['Date (heure de Douala)', 'Utilisateur', 'Téléphone (masqué)', 'Motif', 'Montant', 'Devise', 'Référence du paiement', 'Statut', 'Traité le (heure de Douala)', 'Traité par', 'Référence du remboursement', 'Identifiant utilisateur', 'Identifiant paiement'],
    rows: items.map(r => [
      csvDoualaTime(r.created_at),
      r.user_name,
      r.user_phone_masked,
      REASON_LABELS[r.reason] ?? r.reason,
      r.amount,
      r.currency,
      r.provider_ref,
      REFUND_STATUS_LABELS[r.status] ?? r.status,
      csvDoualaTime(r.resolved_at),
      r.resolved_by ? (r.resolved_by.name ?? 'Sans nom') : null,
      r.resolution_ref,
      r.user_id,
      r.payment_id,
    ]),
  }
}
