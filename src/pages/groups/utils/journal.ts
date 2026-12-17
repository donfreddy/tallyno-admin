import type { JournalEntry } from '@/services/api/groups.api'

import { formatAmount } from '@/utils/format'

/**
 * The decision in the members' words (same sentences as the app's journal), so support reads
 * exactly what the group reads. An event older than its author names the bureau.
 */
export function journalSentence(e: JournalEntry, currency = 'XAF'): string {
  const actor = e.actor_name ?? 'Le bureau'
  const member = e.member_name ?? 'un membre'
  const money = e.amount == null ? '' : ` (${formatAmount(e.amount, currency)})`
  const round = e.round_number == null ? '' : ` du tour ${e.round_number}`
  const days = (n: number) => `${n} ${n > 1 ? 'jours' : 'jour'}`
  switch (e.type) {
    case 'TONTINE_CREATED':
      return 'La tontine a été créée'
    case 'CYCLE_STARTED':
      return e.actor_name == null ? `Le cycle ${e.cycle_number} a commencé` : `${actor} a lancé le cycle ${e.cycle_number}`
    case 'CYCLE_CLOSED':
      return e.actor_name == null ? `Le cycle ${e.cycle_number} est terminé` : `${actor} a clos le cycle ${e.cycle_number}`
    case 'MEMBER_ADDED':
      return `${actor} a ajouté ${member} à la tontine`
    case 'MEMBER_JOINED':
      return `${member} a rejoint la tontine avec le lien`
    case 'MEMBER_REMOVED':
      return `${actor} a retiré ${member} de la tontine`
    case 'MEMBER_BANNED':
      return `${actor} a exclu ${member} de la tontine`
    case 'MEMBER_LEFT':
      return `${member} ne repart pas dans le cycle ${e.cycle_number} et quitte la tontine`
    case 'TREASURER_CHANGED':
      return `${actor} a confié la caisse à ${member}`
    case 'ROUNDS_REORDERED':
      return `${actor} a changé l'ordre des tours`
    case 'ROUND_FORCE_CLOSED': {
      const left = e.count ?? 0
      const rest = left > 0 ? ` : ${left} ${left > 1 ? 'parts restent' : 'part reste'} à payer` : ''
      return `Le tour ${e.round_number} a été clos automatiquement${rest}`
    }
    case 'DRAW_REVEALED':
      return `${actor} a dévoilé le tirage du cycle ${e.cycle_number}`
    case 'COLLECTION_CANCELLED':
      return `${actor} a annulé l'encaissement de ${member}${round}${money}`
    case 'PAYMENT_REFUSED':
      return `${actor} a refusé la déclaration de ${member}${round}${money}`
    case 'POT_HANDED_OVER':
      return `${actor} a remis le pot${round} à ${member}${money}`
    case 'POT_RECEIVED':
      return e.actor_name === e.member_name
        ? `${actor} a confirmé avoir reçu le pot${round}${money}`
        : `${actor} a confirmé que ${member} a reçu le pot${round}${money}`
    case 'POT_NOT_RECEIVED':
      return e.actor_name === e.member_name
        ? `${actor} a signalé ne pas avoir reçu le pot${round}${money}`
        : `${actor} a signalé que ${member} n'a pas reçu le pot${round}${money}`
    case 'DEBT_SETTLED':
      switch (e.detail) {
        case 'WRITTEN_OFF':
          return `${actor} a effacé le reste à payer de ${member}${money}`
        case 'COVERED_BY_CAUTION':
          return `${actor} a réglé le reste à payer de ${member} avec la caution${money}`
        case 'SOLVED_EXTERNALLY':
          return `${actor} a noté le reste à payer de ${member} comme réglé en dehors de l'app${money}`
        default:
          return `${actor} a noté le reste à payer de ${member} comme payé${money}`
      }
    case 'FINE_ISSUED': {
      const why = e.detail == null || e.detail === 'OTHER' || e.detail === 'LATE' ? '' : ` : « ${e.detail} »`
      return e.actor_name == null ? `Amende de retard pour ${member}${money}` : `${actor} a mis une amende à ${member}${money}${why}`
    }
    case 'FINE_DECIDED':
      switch (e.detail) {
        case 'WAIVE':
          return `${actor} a levé l'amende de ${member}${money}`
        case 'REJECT':
          return `${actor} a refusé le paiement de l'amende de ${member}${money}`
        default:
          return `${actor} a noté l'amende de ${member} comme payée${money}`
      }
    case 'OPENING_CHANGED': {
      const n = e.count ?? 0
      if (e.detail === 'AFTER_PREVIOUS') {
        return `${actor} a changé l'ouverture des tours : dès le lendemain de la réunion précédente`
      }
      return n === 0
        ? `${actor} a changé l'ouverture des tours : à leur date`
        : `${actor} a changé l'ouverture des tours : ${days(n)} avant leur date`
    }
    case 'LATE_FINE_RULE_CHANGED':
      return e.amount == null
        ? `${actor} a retiré l'amende de retard`
        : `${actor} a fixé l'amende de retard à ${formatAmount(e.amount, currency)}, ${days(e.count ?? 0)} après la date`
    default:
      return `${actor} a pris une décision`
  }
}
