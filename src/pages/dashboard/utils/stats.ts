import type { DeletionReason } from '@/services/api/stats.api'

export interface Delta {
  /** Rounded percentage versus the previous period, null when it cannot be expressed (previous was 0). */
  percent: number | null
  direction: 'up' | 'down' | 'flat'
}

/** Variation between two periods, or null when there is no previous period to compare to. */
export function computeDelta(current: number, previous: number | undefined): Delta | null {
  if (previous === undefined) {
    return null
  }
  if (previous === 0) {
    return { percent: null, direction: current === 0 ? 'flat' : 'up' }
  }
  const percent = Math.round(((current - previous) / previous) * 100)
  return { percent, direction: percent > 0 ? 'up' : percent < 0 ? 'down' : 'flat' }
}

export function formatDelta(delta: Delta | null): string {
  if (!delta) {
    return ''
  }
  if (delta.percent === null) {
    return delta.direction === 'flat' ? 'Stable' : 'Nouveau'
  }
  const sign = delta.percent > 0 ? '+' : ''
  return `${sign}${delta.percent} %`
}

export interface ChartScale {
  top: number
  ticks: number[]
}

/** A y axis of 4 equal integer steps (1, 2 or 5 times a power of ten) that always contains `max`. */
export function chartScale(max: number): ChartScale {
  const raw = Math.max(max, 1) / 4
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const n = raw / magnitude
  const nice = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
  const step = Math.max(1, nice * magnitude)
  return { top: step * 4, ticks: [0, 1, 2, 3, 4].map(i => i * step) }
}

export interface FunnelRow {
  key: string
  label: string
  count: number
  /** Share of the cohort, 0 to 100. */
  percent: number
}

const FUNNEL_LABELS: Record<string, string> = {
  signed_up: 'Inscrits',
  created_group: 'A créé un groupe',
  group_with_3_members: 'Groupe de 3 membres ou plus',
  first_round_opened: 'Premier tour ouvert',
  first_round_settled: 'Premier tour soldé',
}

export function funnelRows(steps: { key: string, count: number }[], cohortSize: number): FunnelRow[] {
  return steps.map(step => ({
    key: step.key,
    label: FUNNEL_LABELS[step.key] ?? step.key,
    count: step.count,
    percent: cohortSize > 0 ? Math.min(100, Math.round((step.count / cohortSize) * 100)) : 0,
  }))
}

/** Share of rounds settled on time among the rounds that closed, null when none closed. */
export function onTimeShare(onTime: number, withDefault: number): number | null {
  const total = onTime + withDefault
  return total === 0 ? null : Math.round((onTime / total) * 100)
}

/** Failure rate of messages that left the queue (sent or failed), null when none did. */
export function failureRate(sent: number, failed: number): number | null {
  const total = sent + failed
  return total === 0 ? null : Math.round((failed / total) * 100)
}

/** The answers of the app, word for word. */
export const DELETION_REASON_LABELS: Record<DeletionReason, string> = {
  NO_LONGER_USED: 'Je n\'utilise plus Tallyno',
  GROUPS_FINISHED: 'Mes groupes ou tontines sont terminés',
  TOO_COMPLICATED: 'C\'est trop compliqué',
  MISSING_FEATURE: 'Il manque quelque chose dont j\'ai besoin',
  PRIVACY_CONCERN: 'Je m\'inquiète pour mes données',
  OTHER: 'Autre raison',
}

export interface DeletionReasonRow {
  reason: DeletionReason
  label: string
  count: number
  /** Rounded share of the answers, 0 when nobody answered. */
  share: number
}

/** Reasons most given first; a tie keeps the order of the API. */
export function deletionReasonRows(byReason: { reason: DeletionReason, count: number }[]): DeletionReasonRow[] {
  const answered = byReason.reduce((sum, r) => sum + r.count, 0)
  return byReason
    .map((r, i) => ({ ...r, i }))
    .sort((a, b) => b.count - a.count || a.i - b.i)
    .map(({ reason, count }) => ({
      reason,
      label: DELETION_REASON_LABELS[reason] ?? reason,
      count,
      share: answered > 0 ? Math.round((count / answered) * 100) : 0,
    }))
}
