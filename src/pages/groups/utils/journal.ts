import type { JournalEntry } from '@/services/api/groups.api'

import { formatAmount } from '@/utils/format'

import { lateFineWhenShort, meetingHour } from './labels'

/** The three reasons a refusal may give, as the app words them. */
const REFUSAL_REASONS: Record<string, string> = {
  NOTHING_RECEIVED: 'Rien reçu',
  AMOUNT_SHORT: 'Montant incomplet',
  OTHER_NUMBER: 'Autre numéro',
}

/** Someone who left the group or closed their account: the API sends no name, only the flag. */
const FORMER_MEMBER = 'un ancien membre'

/**
 * The decision in the members' words (same sentences as the app's journal), so support reads
 * exactly what the group reads. Who acted is never invented: without an author, the sentence
 * names nobody and guesses no gender.
 */
export function journalSentence(e: JournalEntry, currency = 'XAF', split = false): string {
  const said = sentence(
    { ...e, detail: e.detail_gone === true ? FORMER_MEMBER : e.detail },
    currency,
    split,
  )
  return said.charAt(0).toUpperCase() + said.slice(1)
}

function sentence(e: JournalEntry, currency: string, split: boolean): string {
  const actor = e.actor_gone === true ? FORMER_MEMBER : e.actor_name
  const member = e.member_name ?? (e.member_gone === true ? FORMER_MEMBER : 'un membre')
  const money = e.amount == null ? '' : ` (${formatAmount(e.amount, currency)})`
  const round = e.round_number == null ? '' : ` du tour ${e.round_number}`
  const roundNo = e.round_number == null ? '' : ` ${e.round_number}`
  const days = (n: number) => `${n} ${n > 1 ? 'jours' : 'jour'}`
  // Where members come and go: a tontine, or a split group.
  const to = split ? 'au groupe' : 'à la tontine'
  const into = split ? 'dans le groupe' : 'dans la tontine'
  const from = split ? 'du groupe' : 'de la tontine'
  const the = split ? 'le groupe' : 'la tontine'
  switch (e.type) {
    case 'TONTINE_CREATED':
      return 'La tontine a été créée'
    case 'CYCLE_STARTED':
      return actor == null ? `Le cycle ${e.cycle_number} a commencé` : `${actor} a lancé le cycle ${e.cycle_number}`
    case 'CYCLE_CLOSED':
      return actor == null ? `Le cycle ${e.cycle_number} est terminé` : `${actor} a clos le cycle ${e.cycle_number}`
    case 'CYCLE_RESUMED':
      return actor == null
        ? `La tontine est passée du cahier à Tallyno au tour${roundNo}`
        : `${actor} a passé la tontine du cahier à Tallyno au tour${roundNo}`
    case 'OPENING_DEBT_RECORDED':
      return `Le cahier note que ${member} doit ${formatAmount(e.amount ?? 0, currency)} à ${e.detail ?? 'un membre'} (tour${roundNo})`
    case 'BOOK_GIFT_CORRECTED': {
      // An amount of the paper book corrected (TONTINE.md §29.6.2): the
      // receiver rides in detail, the amount before in count.
      const what = `au tour${roundNo}, ${member} a versé ${formatAmount(e.amount ?? 0, currency)} à ${e.detail ?? 'un membre'} (${formatAmount(e.count ?? 0, currency)} avant)`
      return actor == null ? `Le cahier a été corrigé : ${what}` : `${actor} a corrigé le cahier : ${what}`
    }
    case 'MEMBER_ADDED':
      return actor == null ? `Arrivée de ${member} ${into}` : `${actor} a ajouté ${member} ${to}`
    case 'MEMBER_JOINED':
      return `${member} a rejoint ${the} avec le lien`
    case 'MEMBER_REMOVED':
      return actor == null ? `${member} ne fait plus partie ${from}` : `${actor} a retiré ${member} ${from}`
    case 'MEMBER_MERGED':
      return `${member} a rattaché un autre numéro : sa place en double a été retirée du calendrier`
    case 'MEMBER_BANNED':
      return actor == null ? `Exclusion de ${member} de la tontine` : `${actor} a exclu ${member} de la tontine`
    case 'MEMBER_LEFT':
      if (split)
        return e.detail == null ? `${member} a quitté le groupe` : `${member} a quitté le groupe et l'a confié à ${e.detail}`
      return `${member} ne repart pas dans le cycle ${e.cycle_number} et quitte la tontine`
    case 'GROUP_CREATED': {
      const named = e.detail == null ? '' : ` « ${e.detail} »`
      return actor == null ? `Le groupe${named} a été créé` : `${actor} a créé le groupe${named}`
    }
    case 'GROUP_UPDATED':
      if (e.detail != null)
        return actor == null ? `Le groupe s'appelle maintenant « ${e.detail} »` : `${actor} a renommé le groupe « ${e.detail} »`
      return actor == null ? 'Les informations du groupe ont changé' : `${actor} a modifié les informations du groupe`
    case 'ROLE_CHANGED': {
      const admin = e.detail === 'ADMIN'
      if (actor == null)
        return admin ? `${member} est maintenant admin` : `${member} n'est plus admin`
      return admin ? `${actor} a nommé ${member} admin` : `${actor} a retiré à ${member} son rôle d'admin`
    }
    case 'EXPENSE_DELETED': {
      const what = e.detail == null ? 'une dépense' : `la dépense « ${e.detail} »`
      return actor == null
        ? `${what[0].toUpperCase()}${what.slice(1)} a été supprimée${money}`
        : `${actor} a supprimé ${what}${money}`
    }
    case 'EXPENSE_ENTERED_FOR': {
      const what = e.detail == null ? 'une dépense' : `« ${e.detail} »`
      return `${actor ?? 'Un membre'} a noté que ${member} a payé ${what}${money}`
    }
    case 'REPAYMENT_UNDONE':
      return actor == null
        ? `Le remboursement de ${member} a été annulé${money}`
        : `${actor} a annulé le remboursement de ${member}${money}`
    case 'TREASURER_CHANGED':
      return actor == null ? `La caisse est maintenant tenue par ${member}` : `${actor} a confié la caisse à ${member}`
    case 'ROUNDS_REORDERED':
      return actor == null ? 'L\'ordre des tours a changé' : `${actor} a changé l'ordre des tours`
    case 'ROUNDS_SWAPPED': {
      // The actor accepted the request, or took the round given away (TONTINE.md §31).
      const other = e.other_round_number
      if (actor == null)
        return `${member} a échangé le tour ${e.round_number} contre le tour ${other}`
      return e.detail === 'OPEN'
        ? `${actor} a pris le tour ${e.round_number}, cédé par ${member}`
        : `${member} et ${actor} ont échangé les tours ${e.round_number} et ${other}`
    }
    case 'ROUND_FORCE_CLOSED': {
      const left = e.count ?? 0
      const rest = left > 0 ? ` : ${left} ${left > 1 ? 'parts restent' : 'part reste'} à payer` : ''
      return `Le tour ${e.round_number} a été clos automatiquement${rest}`
    }
    case 'DRAW_REVEALED':
      return actor == null ? `Le tirage du cycle ${e.cycle_number} a été dévoilé` : `${actor} a dévoilé le tirage du cycle ${e.cycle_number}`
    case 'COLLECTION_CANCELLED':
      return actor == null ? `Encaissement de ${member}${round} annulé${money}` : `${actor} a annulé l'encaissement de ${member}${round}${money}`
    case 'PAYMENT_REFUSED': {
      const refused = actor == null ? `Déclaration de ${member}${round} refusée${money}` : `${actor} a refusé la déclaration de ${member}${round}${money}`
      // The reason the bureau chose, when it gave one.
      const reason = e.detail == null ? undefined : REFUSAL_REASONS[e.detail]
      return reason == null ? refused : `${refused} • ${reason}`
    }
    case 'DECLARATION_WITHDRAWN':
      return `${member} a retiré sa déclaration${round}${money}`
    case 'POT_HANDED_OVER':
      return actor == null ? `Pot${roundNo} remis à ${member}${money}` : `${actor} a remis le pot${round} à ${member}${money}`
    case 'POT_RECEIVED':
      if (actor == null)
        return `Pot${roundNo} reçu par ${member}${money}`
      return actor === e.member_name
        ? `${actor} a confirmé avoir reçu le pot${round}${money}`
        : `${actor} a confirmé que ${member} a reçu le pot${round}${money}`
    case 'POT_NOT_RECEIVED':
      if (actor == null)
        return `Pot${roundNo} signalé non reçu par ${member}${money}`
      return actor === e.member_name
        ? `${actor} a signalé ne pas avoir reçu le pot${round}${money}`
        : `${actor} a signalé que ${member} n'a pas reçu le pot${round}${money}`
    case 'DEBT_SETTLED':
      if (actor == null) {
        switch (e.detail) {
          case 'WRITTEN_OFF':
            return `Reste à payer de ${member} effacé${money}`
          case 'COVERED_BY_CAUTION':
            return `Reste à payer de ${member} réglé avec la caution${money}`
          case 'SOLVED_EXTERNALLY':
            return `Reste à payer de ${member} réglé en dehors de l'app${money}`
          default:
            return `Reste à payer de ${member} payé${money}`
        }
      }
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
      return actor == null ? `Amende de retard pour ${member}${money}` : `${actor} a mis une amende à ${member}${money}${why}`
    }
    case 'FINE_DECIDED':
      // Paid in time, written down after the fine fell (TONTINE.md §28.4):
      // nobody decided it, the hour of the payment did.
      if (e.detail === 'LIFTED') {
        return `Amende de retard de ${member}${money} annulée : sa cotisation était remise à temps`
      }
      if (actor == null) {
        switch (e.detail) {
          case 'WAIVE':
            return `Amende de ${member} levée${money}`
          case 'REJECT':
            return `Paiement de l'amende de ${member} refusé${money}`
          case 'DEDUCTED':
            return `Amende de ${member}${money} retenue sur sa cotisation du tour${roundNo}`
          case 'REOPENED':
            return `Amende de ${member}${money} de nouveau due : l'encaissement a été annulé`
          default:
            return `Amende de ${member} payée${money}`
        }
      }
      switch (e.detail) {
        case 'WAIVE':
          return `${actor} a levé l'amende de ${member}${money}`
        case 'REJECT':
          return `${actor} a refusé le paiement de l'amende de ${member}${money}`
        case 'DEDUCTED':
          return `${actor} a retenu l'amende de ${member}${money} sur sa cotisation du tour${roundNo}`
        case 'REOPENED':
          return `${actor} a annulé l'encaissement : l'amende de ${member}${money} est de nouveau due`
        default:
          return `${actor} a noté l'amende de ${member} comme payée${money}`
      }
    case 'OPENING_CHANGED': {
      const n = e.count ?? 0
      const how = e.detail === 'AFTER_PREVIOUS'
        ? 'dès le lendemain de la réunion précédente'
        : n === 0 ? 'à leur date' : `${days(n)} avant leur date`
      return actor == null ? `Ouverture des tours : ${how}` : `${actor} a changé l'ouverture des tours : ${how}`
    }
    case 'FEES_RULE_CHANGED': {
      // The réunion's rule on the withdrawal fee (TONTINE.md §30.4).
      const on = e.detail === 'ON'
      if (actor == null)
        return on ? 'Cotisations envoyées avec les frais de retrait' : 'Frais de retrait plus demandés'
      return on ? `${actor} a demandé d'envoyer avec les frais de retrait` : `${actor} ne demande plus les frais de retrait`
    }
    case 'MEETING_TIME_CHANGED': {
      // detail is the new hour, "HH:mm", or null when it was taken away (TONTINE.md §32).
      if (e.detail == null)
        return actor == null ? 'La réunion n\'a plus d\'heure' : `${actor} a retiré l'heure de la réunion`
      const at = meetingHour(e.detail)
      return actor == null ? `Réunion fixée à ${at}` : `${actor} a fixé la réunion à ${at}`
    }
    case 'PASS_ACTIVATED': {
      // A Pass covered by a credit or a voucher cost nothing: no amount is said.
      const paid = e.amount != null && e.amount > 0 ? ` (${formatAmount(e.amount, currency)})` : ''
      return actor == null
        ? `Le Pass du cycle ${e.cycle_number} est activé${paid}`
        : `${actor} a activé le Pass du cycle ${e.cycle_number}${paid}`
    }
    case 'MEETING_MODE_CHANGED': {
      // detail is the new mode, IN_PERSON or REMOTE (TONTINE.md §34).
      const remote = e.detail === 'REMOTE'
      if (actor == null)
        return remote ? 'La tontine se tient à distance' : 'La tontine se retrouve pour cotiser'
      return remote
        ? `${actor} a indiqué que la tontine se tient à distance`
        : `${actor} a indiqué que la tontine se retrouve pour cotiser`
    }
    case 'LATE_FINE_RULE_CHANGED': {
      // The fine of a member already served rides in detail, as digits.
      const served = e.detail != null && /^\d+$/.test(e.detail) ? Number(e.detail) : null
      const rule = e.amount == null
        ? null
        : `${formatAmount(e.amount, currency)}${served == null ? '' : ` (${formatAmount(served, currency)} après son pot)`} si la part n'est pas là ${lateFineWhenShort(e.count ?? 0)}`
      if (actor == null)
        return rule == null ? 'Plus d\'amende de retard' : `Amende de retard : ${rule}`
      return rule == null ? `${actor} a retiré l'amende de retard` : `${actor} a fixé l'amende de retard à ${rule}`
    }
    default:
      return actor == null ? 'Une décision a été prise' : `${actor} a pris une décision`
  }
}
