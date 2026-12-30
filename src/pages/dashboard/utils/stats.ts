import type { DeletionReason, RetentionCohort, RetentionRate, RetentionWeekState } from '@/services/api/stats.api'

import { count } from '@/utils/format'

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
  second_round_settled: 'Deuxième tour soldé',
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

/** What a dashboard tile shows: the figure, and the line under it. */
export interface TileText {
  value: string
  hint: string
}

/** A return rate tile: a share of signups, or a dash with the reason when there is nothing to divide yet. */
export function retentionTile(rate: RetentionRate): TileText {
  if (rate.cohorts === 0) {
    return { value: '-', hint: 'Aucune semaine terminée pour l\'instant' }
  }
  if (rate.cohort_size === 0) {
    return { value: '-', hint: 'Aucun inscrit dans les semaines terminées' }
  }
  const percent = Math.round((rate.returned / rate.cohort_size) * 100)
  return { value: `${percent} %`, hint: `${rate.returned.toLocaleString('fr-FR')} sur ${count(rate.cohort_size, 'inscrit')}` }
}

/** Live cycles among the active ones. */
export function liveTontinesTile(live: number, active: number, windowDays: number): TileText {
  if (active === 0) {
    return { value: '-', hint: 'Aucun cycle actif' }
  }
  const percent = Math.round((live / active) * 100)
  return {
    value: `${percent} %`,
    hint: `${live.toLocaleString('fr-FR')} sur ${count(active, 'cycle actif', 'cycles actifs')}, un tour clos en ${windowDays} j`,
  }
}

export interface CohortCell {
  week: number
  state: RetentionWeekState
  /** Empty for a week not started, a dash for an empty cohort. */
  text: string
  /** Share of the cohort, 0 to 100, null when there is none to show. */
  percent: number | null
  /** The raw count, for the tooltip. */
  title: string
}

export interface CohortRow {
  weekStart: string
  label: string
  size: number
  cells: CohortCell[]
}

const WEEK_LABEL = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** « Activité mesurée depuis le 12 déc. 2026 », or that nothing is measured yet. */
export function trackedSinceText(trackedSince: string | null): string {
  if (!trackedSince) {
    return 'L\'activité n\'est pas encore mesurée : aucune semaine ne compte.'
  }
  const day = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${trackedSince}T00:00:00Z`))
  return `Activité mesurée depuis le ${day} : une semaine commencée avant est marquée n.m. (non mesuré) et ne compte pas dans les taux.`
}

/** Rows of the cohort table, most recent signup week first. */
export function cohortRows(cohorts: RetentionCohort[]): CohortRow[] {
  return [...cohorts].reverse().map(cohort => ({
    weekStart: cohort.week_start,
    label: WEEK_LABEL.format(new Date(`${cohort.week_start}T00:00:00Z`)),
    size: cohort.size,
    cells: cohort.weeks.map((w) => {
      // Before activity was recorded nobody could be seen: not measured, which is not 0 %.
      if (w.state === 'untracked') {
        return { week: w.week, state: w.state, text: 'n.m.', percent: null, title: 'Non mesuré : l\'activité n\'était pas encore enregistrée' }
      }
      if (w.state === 'future' || w.returned === null) {
        return { week: w.week, state: w.state, text: '', percent: null, title: '' }
      }
      if (cohort.size === 0) {
        return { week: w.week, state: w.state, text: '-', percent: null, title: 'Aucun inscrit cette semaine-là' }
      }
      const percent = Math.round((w.returned / cohort.size) * 100)
      const running = w.state === 'in_progress' ? ', semaine en cours' : ''
      return { week: w.week, state: w.state, text: `${percent} %`, percent, title: `${w.returned} sur ${cohort.size}${running}` }
    }),
  }))
}
