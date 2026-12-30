import type { CycleDetail, CycleListItem, CycleStatus, CycleSwap, GroupSettlement, GroupType, MemberDetail, RoundStatus, SettlementStatus, SwapKind, SwapStatus } from '@/services/api/groups.api'

import { ApiError } from '@/services/api-client'

export const GROUP_TYPE_LABELS: Record<GroupType, string> = {
  SPLIT_BILL: 'Dépenses',
  TONTINE: 'Tontine',
}

export const CYCLE_STATUS_LABELS: Record<CycleStatus, { label: string, variant: 'default' | 'secondary' | 'outline' }> = {
  ACTIVE: { label: 'Actif', variant: 'default' },
  PAUSED: { label: 'En pause', variant: 'secondary' },
  COMPLETED: { label: 'Terminé', variant: 'outline' },
}

export const ROUND_STATUS_LABELS: Record<RoundStatus, { label: string, variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  PENDING: { label: 'En attente', variant: 'outline' },
  OPEN: { label: 'Ouvert', variant: 'default' },
  SETTLED: { label: 'Soldé', variant: 'secondary' },
  SETTLED_WITH_DEFAULT: { label: 'Soldé avec impayés', variant: 'destructive' },
  HELD_BEFORE_TALLYNO: { label: 'Tenu avant Tallyno', variant: 'outline' },
}

const WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const WEEK_ORDER: Record<string, string> = { FIRST: 'premier', SECOND: 'deuxième', THIRD: 'troisième', FOURTH: 'quatrième', LAST: 'dernier' }

function weekday(n: number | null): string {
  return n && n >= 1 && n <= 7 ? WEEKDAYS[n - 1] : 'jour inconnu'
}

/** Day 31 of a monthly date cycle means the last day of every month, as on the server. */
const LAST_DAY_OF_MONTH = 31

function dayOfMonth(n: number | null): string {
  if (n === LAST_DAY_OF_MONTH)
    return 'dernier jour'
  // French writes the first of the month "1er".
  return n === 1 ? '1er' : String(n ?? '?')
}

/** "Mensuel, le 5", "Chaque lundi"... from the recurrence fields of a cycle. */
export function describeSchedule(c: Pick<CycleDetail, 'frequency_type' | 'day_of_week' | 'week_order' | 'day_of_month'>): string {
  switch (c.frequency_type) {
    case 'WEEKLY':
      return `Chaque ${weekday(c.day_of_week)}`
    case 'BIWEEKLY':
      return `Un ${weekday(c.day_of_week)} sur deux`
    case 'MONTHLY_DATE':
      return `Mensuel, le ${dayOfMonth(c.day_of_month)}`
    case 'MONTHLY_RELATIVE':
      return `Mensuel, le ${WEEK_ORDER[c.week_order ?? ''] ?? '?'} ${weekday(c.day_of_week)}`
    default:
      return c.frequency_type
  }
}

/**
 * How much each member gives, for a reciprocal cycle (TONTINE.md §29): at
 * least the base, given back at the giver's round, and the cap. Null for a
 * fixed share, said by the amount alone.
 */
export function describeContribution(
  c: Pick<CycleListItem, 'cycle_amount' | 'contribution_mode' | 'max_contribution'>,
  money: (amount: number) => string,
): string | null {
  if (c.contribution_mode !== 'RECIPROCAL')
    return null
  const cap = c.max_contribution ? `plafond ${money(c.max_contribution)}` : 'sans plafond'
  return `Chacun choisit sa cotisation : au moins ${money(c.cycle_amount)}, rendue au tour de celui qui a donné, ${cap}`
}

/** Default forced close of a round when the cycle sets no grace period. */
const DEFAULT_GRACE_DAYS = 7

const days = (n: number) => `${n} jour${n > 1 ? 's' : ''}`

/** The hour itself when it is one ("HH:mm", a quarter hour), else null: all day. */
export function validMeetingTime(value: string | null | undefined): string | null {
  return value != null && /^(?:[01]\d|2[0-3]):(?:00|15|30|45)$/.test(value) ? value : null
}

/** A meeting hour as the app says it in French: "20:00" is "20 h", "08:30" is "8 h 30". */
export function meetingHour(hhmm: string): string {
  if (validMeetingTime(hhmm) == null)
    return hhmm
  const [h, m] = hhmm.split(':').map(Number)
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`
}

/**
 * When a late fine falls, said exactly (TONTINE.md §18.1 and §32): -1 at
 * midnight as the due day starts, whatever the hour; with a meeting hour, 0
 * and N fall at that hour on the due day or N days after; without one, 0 at
 * midnight as the due day ends, N at the end of the Nth day after.
 */
function lateFineWhen(delayDays: number, stored?: string | null): string {
  const meetingTime = validMeetingTime(stored)
  if (delayDays < 0)
    return 'avant le jour de l\'échéance (à minuit, au début du jour)'
  if (meetingTime) {
    return delayDays === 0
      ? `à ${meetingHour(meetingTime)} le jour de l'échéance`
      : `à ${meetingHour(meetingTime)}, ${days(delayDays)} après l'échéance`
  }
  if (delayDays === 0)
    return 'le jour de l\'échéance (à minuit, à la fin du jour)'
  if (delayDays === 1)
    return `${days(1)} après l'échéance (à minuit, à la fin du lendemain)`
  return `${days(delayDays)} après l'échéance (à minuit, à la fin du ${delayDays}e jour)`
}

/** The rule alone, word for word as the app's journal says it. */
export function lateFineWhenShort(delayDays: number): string {
  if (delayDays < 0)
    return 'avant le jour de la réunion'
  if (delayDays === 0)
    return 'le jour de la réunion'
  return `${days(delayDays)} après la réunion`
}

/** How a cycle meets, in the app's words. */
export const MEETING_MODE_LABELS: Record<string, string> = {
  IN_PERSON: 'Les membres se retrouvent pour cotiser',
  REMOTE: 'Tout se passe à distance',
}

/**
 * The rules a cycle runs with, one line each: when a round opens, when it is
 * closed, and the late fine. Amounts go through [money] so the page keeps its
 * currency formatting.
 */
export function describeCycleRules(
  c: Pick<CycleDetail, 'grace_period_days' | 'late_fine_amount' | 'late_fine_delay_days' | 'open_days_before' | 'opens_after_previous_round' | 'late_fine_served_amount' | 'send_with_fees' | 'meeting_time' | 'meeting_mode'>,
  money: (amount: number) => string,
): string[] {
  const grace = c.grace_period_days > 0 ? c.grace_period_days : DEFAULT_GRACE_DAYS
  return [
    // How the cycle meets (TONTINE.md §34), said once the API tells it.
    ...(c.meeting_mode ? [MEETING_MODE_LABELS[c.meeting_mode] ?? c.meeting_mode] : []),
    // Said only when set: without an hour the réunion lasts the whole day (TONTINE.md §32).
    // This page keeps one vocabulary for the staff: the line above says how
    // the cycle meets, the rules below are worded the same either way.
    ...(validMeetingTime(c.meeting_time)
      ? [`Réunion à ${meetingHour(c.meeting_time!)}`]
      : []),
    c.opens_after_previous_round
      ? 'Ouverture dès le lendemain de la réunion précédente'
      : c.open_days_before > 0
        ? `Ouverture ${days(c.open_days_before)} avant l'échéance`
        : 'Ouverture le jour de l\'échéance',
    `Clôture forcée ${days(grace)} après l'échéance${c.grace_period_days > 0 ? '' : ' (par défaut)'}`,
    c.late_fine_amount
      ? `Amende de retard : ${money(c.late_fine_amount)}${c.late_fine_served_amount ? ` (${money(c.late_fine_served_amount)} après son pot)` : ''}, ${lateFineWhen(c.late_fine_delay_days, c.meeting_time)}`
      : 'Pas d\'amende de retard',
    // Said only when on: the fee is a note on each payment (TONTINE.md §30).
    ...(c.send_with_fees ? ['Cotisations envoyées avec les frais de retrait, dits par chaque payeur'] : []),
  ]
}

export const COLLECTION_LABELS = { DIRECT_P2P: 'Direct entre membres', MAMBO: 'Trésorier (MAMBO)' } as const

/** Share of members who paid a round, null when nobody is expected. */
export function paidShare(paid: number, expected: number): number | null {
  return expected > 0 ? Math.round((paid / expected) * 100) : null
}

/**
 * The pot of a round is known, except for a meeting held in the paper book of a reciprocal cycle:
 * what the members served there gave each other is not typed (TONTINE.md §29.6.3).
 */
export function potKnown(mode: string | undefined, roundStatus: string): boolean {
  return !(mode === 'RECIPROCAL' && roundStatus === 'HELD_BEFORE_TALLYNO')
}

export const STRATEGY_LABELS: Record<string, string> = {
  CARRY_OVER_DEBT: 'Dette reportée',
  WRITTEN_OFF: 'Dette abandonnée',
  SOLVED_EXTERNALLY: 'Réglé hors application',
  COVERED_BY_CAUTION: 'Couvert par la caution',
}

export const SETTLEMENT_STATUS_LABELS: Record<SettlementStatus, { label: string, variant: 'default' | 'secondary' | 'outline' }> = {
  PENDING_CONFIRMATION: { label: 'À confirmer', variant: 'default' },
  CONFIRMED: { label: 'Confirmé', variant: 'secondary' },
  CANCELLED: { label: 'Annulé', variant: 'outline' },
}

/**
 * The badge of a payment: a cancelled one says whether the payee refused it, or undid a
 * repayment they had noted themselves.
 */
export function settlementStatusLabel(s: Pick<GroupSettlement, 'status' | 'refused' | 'undone'>): { label: string, variant: 'default' | 'secondary' | 'outline' } {
  if (s.status === 'CANCELLED' && s.refused)
    return { label: 'Pas reçu', variant: 'outline' }
  if (s.status === 'CANCELLED' && s.undone)
    return { label: 'Saisie annulée', variant: 'outline' }
  return SETTLEMENT_STATUS_LABELS[s.status] ?? { label: s.status, variant: 'outline' }
}

export const SETTLEMENT_METHOD_LABELS: Record<GroupSettlement['method'], string> = {
  CASH: 'Espèces',
  MANUAL_MOBILE_MONEY: 'Mobile Money',
  OTHER: 'Autre',
}

export const SETTLEMENT_TARGET_LABELS: Record<GroupSettlement['target_type'], string> = {
  EXPENSE: 'Une dépense',
  AMENDMENT: 'Une correction',
  GROUP_BALANCE: 'Solde du groupe',
}

/** "Alice → Bob", with the name of a deleted account spelled out. */
export function settlementParties(s: Pick<GroupSettlement, 'payer_label' | 'payee_label'>): string {
  return `${s.payer_label ?? 'Compte supprimé'} → ${s.payee_label ?? 'Compte supprimé'}`
}

/** A round swap (TONTINE.md §31): asked of a member, or given away. */
export const SWAP_KIND_LABELS: Record<SwapKind, string> = {
  DIRECT: 'Échange demandé',
  OPEN: 'Tour cédé',
}

export const SWAP_STATUS_LABELS: Record<SwapStatus, { label: string, variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  PENDING: { label: 'En attente', variant: 'default' },
  ACCEPTED: { label: 'Fait', variant: 'secondary' },
  DECLINED: { label: 'Refusé', variant: 'outline' },
  CANCELLED: { label: 'Annulé', variant: 'outline' },
  EXPIRED: { label: 'Expiré', variant: 'outline' },
}

/**
 * The status shown: a request still PENDING past its time is over, even
 * before the daily pass marks it EXPIRED.
 */
export function swapStatus(s: Pick<CycleSwap, 'status' | 'expires_at'>, now: Date = new Date()): SwapStatus {
  return s.status === 'PENDING' && new Date(s.expires_at).getTime() <= now.getTime() ? 'EXPIRED' : s.status
}

/**
 * Who swaps with whom: "Awa avec Ben"; an offer not taken, "Awa, en attente
 * d'un preneur" while it stands, "Awa, sans preneur" once it ended.
 */
export function swapParties(s: Pick<CycleSwap, 'kind' | 'status' | 'expires_at' | 'requester_label' | 'counterpart_label'>, now: Date = new Date()): string {
  const requester = s.requester_label ?? 'Compte supprimé'
  if (s.counterpart_label != null)
    return `${requester} avec ${s.counterpart_label}`
  if (s.kind !== 'OPEN')
    return requester
  return swapStatus(s, now) === 'PENDING' ? `${requester}, en attente d'un preneur` : `${requester}, sans preneur`
}

/** The rounds of a swap: "5 mars contre 5 juillet", "5 mars, pas après le tour 6". */
export function swapRounds(s: Pick<CycleSwap, 'from_due_date' | 'to_due_date' | 'latest_meeting'>, date: (iso: string) => string): string {
  if (s.to_due_date != null)
    return `${date(s.from_due_date)} contre ${date(s.to_due_date)}`
  return s.latest_meeting != null
    ? `${date(s.from_due_date)}, pas après le tour ${s.latest_meeting}`
    : date(s.from_due_date)
}

/** "Signé (anglais)": the contract and the language it was read in. */
export function contractLabel(m: Pick<MemberDetail, 'contract_signed' | 'contract_language'>): string {
  if (!m.contract_signed)
    return 'Non signé'
  return m.contract_language === 'en' ? 'Signé (anglais)' : 'Signé (français)'
}

/** Why deleting a group failed, said for support rather than for the app's president. */
export function deleteGroupErrorText(e: unknown): string {
  if (e instanceof ApiError && e.status === 409) {
    return 'De l\'argent a été enregistré dans ce groupe : il garde son historique, il ne se supprime pas.'
  }
  return e instanceof ApiError ? e.message : 'Suppression impossible.'
}
