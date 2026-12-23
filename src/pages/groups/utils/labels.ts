import type { CycleDetail, CycleListItem, CycleStatus, GroupSettlement, GroupType, MemberDetail, RoundStatus, SettlementStatus } from '@/services/api/groups.api'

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

/**
 * The rules a cycle runs with, one line each: when a round opens, when it is
 * closed, and the late fine. Amounts go through [money] so the page keeps its
 * currency formatting.
 */
export function describeCycleRules(
  c: Pick<CycleDetail, 'grace_period_days' | 'late_fine_amount' | 'late_fine_delay_days' | 'open_days_before' | 'late_fine_served_amount' | 'send_with_fees'>,
  money: (amount: number) => string,
): string[] {
  const grace = c.grace_period_days > 0 ? c.grace_period_days : DEFAULT_GRACE_DAYS
  return [
    c.open_days_before > 0
      ? `Ouverture ${days(c.open_days_before)} avant l'échéance`
      : 'Ouverture le jour de l\'échéance',
    `Clôture forcée ${days(grace)} après l'échéance${c.grace_period_days > 0 ? '' : ' (par défaut)'}`,
    c.late_fine_amount
      ? `Amende de retard : ${money(c.late_fine_amount)}${c.late_fine_served_amount ? ` (${money(c.late_fine_served_amount)} après son pot)` : ''}, ${c.late_fine_delay_days > 0 ? `${days(c.late_fine_delay_days)} après l'échéance` : 'dès l\'échéance'}`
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

/** "Signé (anglais)": the contract and the language it was read in. */
export function contractLabel(m: Pick<MemberDetail, 'contract_signed' | 'contract_language'>): string {
  if (!m.contract_signed)
    return 'Non signé'
  return m.contract_language === 'en' ? 'Signé (anglais)' : 'Signé (français)'
}
