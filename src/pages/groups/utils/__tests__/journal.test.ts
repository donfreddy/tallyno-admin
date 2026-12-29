import { describe, expect, it } from 'vitest'

import type { JournalEntry } from '@/services/api/groups.api'

import { journalSentence } from '../journal'

function entry(over: Partial<JournalEntry>): JournalEntry {
  return {
    id: 'e1',
    at: '2026-12-01T10:00:00Z',
    type: 'MEMBER_ADDED',
    actor_name: 'Awa',
    member_name: 'Bob',
    amount: null,
    round_number: null,
    cycle_number: null,
    count: null,
    detail: null,
    ...over,
  }
}

const plain = (s: string) => s.replace(/\u202F|\xA0/g, ' ')

describe('journalSentence', () => {
  it('says who did what to whom, as the app does', () => {
    expect(journalSentence(entry({}))).toBe('Awa a ajouté Bob à la tontine')
    expect(journalSentence(entry({ type: 'MEMBER_BANNED' }))).toBe('Awa a exclu Bob de la tontine')
    expect(journalSentence(entry({ type: 'TREASURER_CHANGED' }))).toBe('Awa a confié la caisse à Bob')
  })

  it('a tontine taken over from a paper book, and the debts the book shows', () => {
    expect(journalSentence(entry({ type: 'CYCLE_RESUMED', round_number: 5 }))).toBe(
      'Awa a passé la tontine du cahier à Tallyno au tour 5',
    )
    expect(plain(journalSentence(entry({
      type: 'OPENING_DEBT_RECORDED',
      member_name: 'Fred',
      amount: 10000,
      round_number: 3,
      detail: 'Clé',
    })))).toBe('Le cahier note que Fred doit 10 000 XAF à Clé (tour 3)')
  })

  it('a fine cut from a contribution, a fine for those already served', () => {
    expect(plain(journalSentence(entry({
      type: 'FINE_DECIDED',
      member_name: 'Paul',
      amount: 1000,
      round_number: 5,
      detail: 'DEDUCTED',
    })))).toBe('Awa a retenu l\'amende de Paul (1 000 XAF) sur sa cotisation du tour 5')
    expect(plain(journalSentence(entry({
      type: 'FINE_DECIDED',
      member_name: 'Paul',
      amount: 1000,
      detail: 'REOPENED',
    })))).toBe('Awa a annulé l\'encaissement : l\'amende de Paul (1 000 XAF) est de nouveau due')
    expect(plain(journalSentence(entry({
      type: 'FINE_DECIDED',
      member_name: 'Paul',
      amount: 500,
      detail: 'LIFTED',
    })))).toBe('Amende de retard de Paul (500 XAF) annulée : sa cotisation était remise à temps')
    expect(plain(journalSentence(entry({
      type: 'LATE_FINE_RULE_CHANGED',
      amount: 1000,
      count: 0,
      detail: '2000',
    })))).toContain('(2 000 XAF après son pot)')
  })

  it('never invents an author, never guesses a gender', () => {
    expect(journalSentence(entry({ type: 'ROUNDS_REORDERED', actor_name: null }))).toBe('L\'ordre des tours a changé')
    expect(journalSentence(entry({ type: 'MEMBER_ADDED', actor_name: null }))).toBe('Arrivée de Bob dans la tontine')
    expect(journalSentence(entry({ type: 'MEMBER_REMOVED', actor_name: null }))).toBe('Bob ne fait plus partie de la tontine')
  })

  it('a place in double giving way is the member\'s own doing', () => {
    expect(journalSentence(entry({ type: 'MEMBER_MERGED', actor_name: 'Bob' })))
      .toBe('Bob a rattaché un autre numéro : sa place en double a été retirée du calendrier')
  })

  it('adds the round and the amount in the group currency', () => {
    expect(plain(journalSentence(entry({ type: 'PAYMENT_REFUSED', round_number: 3, amount: 10000 }), 'XAF')))
      .toBe('Awa a refusé la déclaration de Bob du tour 3 (10 000 XAF)')
  })

  it('a refusal says why; a declaration taken back says who', () => {
    expect(plain(journalSentence(entry({ type: 'PAYMENT_REFUSED', round_number: 3, amount: 10000, detail: 'AMOUNT_SHORT' }), 'XAF')))
      .toBe('Awa a refusé la déclaration de Bob du tour 3 (10 000 XAF) • Montant incomplet')
    expect(journalSentence(entry({ type: 'PAYMENT_REFUSED', round_number: 3, detail: 'SOMETHING_NEW' })))
      .toBe('Awa a refusé la déclaration de Bob du tour 3')
    expect(plain(journalSentence(entry({ type: 'DECLARATION_WITHDRAWN', actor_name: 'Bob', round_number: 3, amount: 10000 }), 'XAF')))
      .toBe('Bob a retiré sa déclaration du tour 3 (10 000 XAF)')
  })

  it('tells a pot received by oneself apart from one confirmed by another', () => {
    expect(journalSentence(entry({ type: 'POT_RECEIVED', member_name: 'Awa', round_number: 2 })))
      .toBe('Awa a confirmé avoir reçu le pot du tour 2')
    expect(journalSentence(entry({ type: 'POT_RECEIVED', round_number: 2 })))
      .toBe('Awa a confirmé que Bob a reçu le pot du tour 2')
  })

  it('words the opening of the rounds and the late fine rule', () => {
    expect(journalSentence(entry({ type: 'OPENING_CHANGED', detail: 'AFTER_PREVIOUS' })))
      .toBe('Awa a changé l\'ouverture des tours : dès le lendemain de la réunion précédente')
    expect(journalSentence(entry({ type: 'OPENING_CHANGED', count: 1 })))
      .toBe('Awa a changé l\'ouverture des tours : 1 jour avant leur date')
    expect(journalSentence(entry({ type: 'OPENING_CHANGED', count: 0 })))
      .toBe('Awa a changé l\'ouverture des tours : à leur date')
    expect(journalSentence(entry({ type: 'LATE_FINE_RULE_CHANGED', amount: null }))).toBe('Awa a retiré l\'amende de retard')
    expect(plain(journalSentence(entry({ type: 'LATE_FINE_RULE_CHANGED', amount: 500, count: 3 }))))
      .toBe('Awa a fixé l\'amende de retard à 500 XAF si la part n\'est pas là 3 jours après la réunion')
    expect(plain(journalSentence(entry({ type: 'LATE_FINE_RULE_CHANGED', amount: 500, count: -1 }))))
      .toBe('Awa a fixé l\'amende de retard à 500 XAF si la part n\'est pas là avant le jour de la réunion')
    expect(plain(journalSentence(entry({ type: 'LATE_FINE_RULE_CHANGED', amount: 500, count: 0 }))))
      .toBe('Awa a fixé l\'amende de retard à 500 XAF si la part n\'est pas là le jour de la réunion')
  })

  it('words a Pass turned on, with its price when one was paid', () => {
    const pass = { type: 'PASS_ACTIVATED', cycle_number: 2, member_name: null }
    expect(plain(journalSentence(entry({ ...pass, amount: 10000 })))).toBe('Awa a activé le Pass du cycle 2 (10 000 XAF)')
    expect(journalSentence(entry({ ...pass, amount: 0 }))).toBe('Awa a activé le Pass du cycle 2')
    expect(journalSentence(entry({ ...pass, amount: 0, actor_name: null }))).toBe('Le Pass du cycle 2 est activé')
    expect(journalSentence(entry({ ...pass, amount: 0, actor_name: null, actor_gone: true }))).toBe('Un ancien membre a activé le Pass du cycle 2')
  })

  it('words how the tontine meets, with or without its author', () => {
    expect(journalSentence(entry({ type: 'MEETING_MODE_CHANGED', detail: 'REMOTE' }))).toBe('Awa a indiqué que la tontine se tient à distance')
    expect(journalSentence(entry({ type: 'MEETING_MODE_CHANGED', detail: 'IN_PERSON' }))).toBe('Awa a indiqué que la tontine se retrouve pour cotiser')
    expect(journalSentence(entry({ type: 'MEETING_MODE_CHANGED', detail: 'REMOTE', actor_name: null }))).toBe('La tontine se tient à distance')
    expect(journalSentence(entry({ type: 'MEETING_MODE_CHANGED', detail: 'IN_PERSON', actor_name: null }))).toBe('La tontine se retrouve pour cotiser')
  })

  it('words the meeting hour, set or taken away, with or without its author', () => {
    expect(journalSentence(entry({ type: 'MEETING_TIME_CHANGED', detail: '20:00' }))).toBe('Awa a fixé la réunion à 20 h')
    expect(journalSentence(entry({ type: 'MEETING_TIME_CHANGED', detail: '08:30', actor_name: null }))).toBe('Réunion fixée à 8 h 30')
    expect(journalSentence(entry({ type: 'MEETING_TIME_CHANGED', detail: null }))).toBe('Awa a retiré l\'heure de la réunion')
    expect(journalSentence(entry({ type: 'MEETING_TIME_CHANGED', detail: null, actor_name: null }))).toBe('La réunion n\'a plus d\'heure')
  })

  it('words the fee rule, with or without its author', () => {
    expect(journalSentence(entry({ type: 'FEES_RULE_CHANGED', detail: 'ON' })))
      .toBe('Awa a demandé d\'envoyer avec les frais de retrait')
    expect(journalSentence(entry({ type: 'FEES_RULE_CHANGED', detail: 'OFF' })))
      .toBe('Awa ne demande plus les frais de retrait')
    expect(journalSentence(entry({ type: 'FEES_RULE_CHANGED', detail: 'OFF', actor_name: null })))
      .toBe('Frais de retrait plus demandés')
  })

  it('words a correction of the paper book, with the amount before', () => {
    const fix = { type: 'BOOK_GIFT_CORRECTED', member_name: 'Louis', amount: 10000, round_number: 3, count: 5000, detail: 'Moses' }
    expect(plain(journalSentence(entry(fix))))
      .toBe('Awa a corrigé le cahier : au tour 3, Louis a versé 10 000 XAF à Moses (5 000 XAF avant)')
    expect(plain(journalSentence(entry({ ...fix, actor_name: null }))))
      .toBe('Le cahier a été corrigé : au tour 3, Louis a versé 10 000 XAF à Moses (5 000 XAF avant)')
  })

  it('words a round swap, asked or taken, with or without its author', () => {
    const swap = { type: 'ROUNDS_SWAPPED', actor_name: 'Clé', member_name: 'Ben', round_number: 2, other_round_number: 3, detail: 'DIRECT' }
    expect(journalSentence(entry(swap))).toBe('Ben et Clé ont échangé les tours 2 et 3')
    expect(journalSentence(entry({ ...swap, detail: 'OPEN' }))).toBe('Clé a pris le tour 2, cédé par Ben')
    expect(journalSentence(entry({ ...swap, actor_name: null }))).toBe('Ben a échangé le tour 2 contre le tour 3')
  })

  it('words a forced close and a fine with its reason', () => {
    expect(journalSentence(entry({ type: 'ROUND_FORCE_CLOSED', actor_name: null, round_number: 4, count: 2 })))
      .toBe('Le tour 4 a été clos automatiquement : 2 parts restent à payer')
    expect(plain(journalSentence(entry({ type: 'FINE_ISSUED', amount: 1000, detail: 'Absent à la réunion' }))))
      .toBe('Awa a mis une amende à Bob (1 000 XAF) : « Absent à la réunion »')
  })

  it('never throws on an unknown type', () => {
    expect(journalSentence(entry({ type: 'SOMETHING_NEW' }))).toBe('Awa a pris une décision')
  })
})

describe('journalSentence of a split group', () => {
  const split = (over: Partial<JournalEntry>) => journalSentence(entry(over), 'XAF', true)

  it('speaks of the group', () => {
    expect(split({ type: 'MEMBER_ADDED', actor_name: 'Awa', member_name: 'Bob' })).toBe('Awa a ajouté Bob au groupe')
    expect(split({ type: 'MEMBER_LEFT', member_name: 'Awa', detail: 'Bob' })).toBe('Awa a quitté le groupe et l\'a confié à Bob')
    expect(split({ type: 'ROLE_CHANGED', actor_name: 'Awa', member_name: 'Bob', detail: 'ADMIN' })).toBe('Awa a nommé Bob admin')
    expect(split({ type: 'GROUP_UPDATED', actor_name: 'Awa', detail: 'Coloc 2' })).toBe('Awa a renommé le groupe « Coloc 2 »')
    expect(split({ type: 'EXPENSE_DELETED', actor_name: 'Bob', detail: 'Gaz', amount: 4000 })).toMatch(/^Bob a supprimé la dépense « Gaz » \(4.000 XAF\)$/)
    expect(split({ type: 'EXPENSE_ENTERED_FOR', actor_name: 'Awa', member_name: 'Maman', detail: 'Gaz', amount: 3000 })).toMatch(/^Awa a noté que Maman a payé « Gaz » \(3.000 XAF\)$/)
    expect(split({ type: 'REPAYMENT_UNDONE', actor_name: 'Awa', member_name: 'Paul', amount: 8000 })).toMatch(/^Awa a annulé le remboursement de Paul \(8.000 XAF\)$/)
  })

  it('a tontine keeps its words', () => {
    expect(journalSentence(entry({ type: 'MEMBER_ADDED', actor_name: 'Awa', member_name: 'Bob' }))).toBe('Awa a ajouté Bob à la tontine')
  })

  it('someone who left is a former member, never a made-up name', () => {
    expect(journalSentence(entry({ actor_name: null, actor_gone: true }))).toBe('Un ancien membre a ajouté Bob à la tontine')
    expect(journalSentence(entry({ member_name: null, member_gone: true }))).toBe('Awa a ajouté un ancien membre à la tontine')
    expect(journalSentence(entry({ type: 'MEMBER_JOINED', actor_name: null, member_name: null, member_gone: true }))).toBe(
      'Un ancien membre a rejoint la tontine avec le lien',
    )
    expect(
      plain(journalSentence(entry({ type: 'OPENING_DEBT_RECORDED', amount: 5000, round_number: 2, detail: null, detail_gone: true }))),
    ).toContain('à un ancien membre (tour 2)')
    // No author at all stays a sentence without anyone.
    expect(journalSentence(entry({ type: 'MEMBER_ADDED', actor_name: null }))).toBe('Arrivée de Bob dans la tontine')
  })
})
