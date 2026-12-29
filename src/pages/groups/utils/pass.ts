import type { GroupPass, PassState } from '@/services/api/groups.api'

import { formatAmount, formatDate, formatDateTime } from '@/utils/format'

export const PASS_STATE_LABELS: Record<PassState, string> = {
  FOUNDER: 'Offert (groupe fondateur)',
  PASS: 'Acheté',
  TRIAL: 'Essai offert',
  FREE: 'Sans Pass',
  NOT_SOLD: 'Pas vendu dans cette devise',
}

const LEVEL_NOTES: Record<GroupPass['messages']['level'], string> = {
  OK: '',
  LOW: ', bientôt épuisés (le bureau est prévenu)',
  SPENT: ', épuisés (les rappels continuent par notification)',
}

/**
 * The Pass of a cycle as rows of a card: where it stands, what it sent of
 * its paid messages, and the payment that bought it. The Pass is priced in
 * FCFA, whatever the group's currency.
 */
export function passRows(pass: GroupPass): { label: string, value: string }[] {
  const rows = [
    {
      label: 'État',
      // While nothing is sold, no state locks anything.
      value: pass.enforced ? PASS_STATE_LABELS[pass.state] : `${PASS_STATE_LABELS[pass.state]} (prix pas activé, rien n'est verrouillé)`,
    },
  ]
  if (pass.trial_ends_at && (pass.state === 'TRIAL' || pass.state === 'FREE'))
    rows.push({ label: pass.state === 'TRIAL' ? 'Fin de l\'essai' : 'Essai fini le', value: formatDate(pass.trial_ends_at) })
  if (pass.price != null && pass.state !== 'PASS')
    rows.push({ label: 'À payer pour l\'activer', value: formatAmount(pass.price) })
  rows.push({
    label: 'Messages payants',
    value: `${pass.messages.used} sur ${pass.messages.quota}${LEVEL_NOTES[pass.messages.level]}`,
  })
  if (pass.paid_at) {
    rows.push({ label: 'Payé le', value: formatDateTime(pass.paid_at) })
    rows.push({
      label: 'Montant',
      value: pass.amount ? formatAmount(pass.amount) : '0, couvert par un crédit ou un bon',
    })
    rows.push({ label: 'Référence du paiement', value: pass.reference ?? 'Aucune' })
  }
  return rows
}
