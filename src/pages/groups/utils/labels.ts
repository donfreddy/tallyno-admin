import type { CycleDetail, CycleStatus, GroupType, RoundStatus } from '@/services/api/groups.api'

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
