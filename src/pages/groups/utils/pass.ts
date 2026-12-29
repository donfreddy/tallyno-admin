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
  // The rule, not a fact about this group: the admin cannot see what was read.
  LOW: ', bientôt épuisés (une alerte part au bureau, une fois par cycle)',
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
  if (pass.price != null && pass.state !== 'PASS') {
    // Nothing is asked of anyone while the price is off: it is only planned.
    rows.push({
      label: pass.enforced ? 'À payer pour l\'activer' : 'Prix prévu',
      value: pass.enforced ? formatAmount(pass.price) : `${formatAmount(pass.price)}, pas encore demandé`,
    })
  }
  rows.push({
    label: 'Messages payants',
    // A cycle without a Pass sends none: a count would read as a balance.
    value: pass.enforced && pass.state === 'FREE'
      ? 'Aucun, ce cycle n\'a pas de Pass'
      : `${pass.messages.used} sur ${pass.messages.quota}${LEVEL_NOTES[pass.messages.level]}`,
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
