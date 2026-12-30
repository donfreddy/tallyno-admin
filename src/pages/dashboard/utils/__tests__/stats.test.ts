import { describe, expect, it } from 'vitest'

import type { RetentionCohort } from '@/services/api/stats.api'

import { chartScale, cohortRows, computeDelta, deletionReasonRows, failureRate, formatDelta, funnelRows, liveTontinesTile, onTimeShare, retentionTile, trackedSinceText } from '../stats'

describe('computeDelta', () => {
  it('returns null when there is no previous period', () => {
    expect(computeDelta(10, undefined)).toBeNull()
  })

  it('computes a rounded percentage', () => {
    expect(computeDelta(128, 114)).toEqual({ percent: 12, direction: 'up' })
    expect(computeDelta(80, 100)).toEqual({ percent: -20, direction: 'down' })
    expect(computeDelta(100, 100)).toEqual({ percent: 0, direction: 'flat' })
  })

  it('does not divide by zero', () => {
    expect(computeDelta(5, 0)).toEqual({ percent: null, direction: 'up' })
    expect(computeDelta(0, 0)).toEqual({ percent: null, direction: 'flat' })
  })
})

describe('formatDelta', () => {
  it('formats signs and the special cases', () => {
    expect(formatDelta(computeDelta(128, 114))).toBe('+12 %')
    expect(formatDelta(computeDelta(80, 100))).toBe('-20 %')
    expect(formatDelta(computeDelta(5, 0))).toBe('Nouveau')
    expect(formatDelta(computeDelta(0, 0))).toBe('Stable')
    expect(formatDelta(null)).toBe('')
  })
})

describe('chartScale', () => {
  it('always contains the max and uses 4 equal integer steps', () => {
    for (const max of [0, 1, 3, 7, 18, 99, 100, 431, 1999, 123456]) {
      const { top, ticks } = chartScale(max)
      expect(top).toBeGreaterThanOrEqual(max)
      expect(ticks).toHaveLength(5)
      expect(ticks[4]).toBe(top)
      const step = ticks[1] - ticks[0]
      expect(Number.isInteger(step)).toBe(true)
      expect(ticks.every((t, i) => t === i * step)).toBe(true)
    }
  })

  it('gives readable round steps', () => {
    expect(chartScale(0).ticks).toEqual([0, 1, 2, 3, 4])
    expect(chartScale(18).ticks).toEqual([0, 5, 10, 15, 20])
    // 431 needs a step above 100 (top 400 is too low): the next round step is 200.
    expect(chartScale(431)).toEqual({ top: 800, ticks: [0, 200, 400, 600, 800] })
  })
})

describe('funnelRows', () => {
  it('labels steps and computes shares of the cohort', () => {
    const rows = funnelRows([
      { key: 'signed_up', count: 128 },
      { key: 'created_group', count: 71 },
      { key: 'first_round_settled', count: 18 },
    ], 128)
    expect(rows.map(r => r.percent)).toEqual([100, 55, 14])
    expect(rows[0].label).toBe('Inscrits')
  })

  it('handles an empty cohort and unknown keys', () => {
    expect(funnelRows([{ key: 'mystery', count: 0 }], 0)).toEqual([{ key: 'mystery', label: 'mystery', count: 0, percent: 0 }])
  })
})

describe('onTimeShare and failureRate', () => {
  it('return null when nothing closed or left the queue', () => {
    expect(onTimeShare(0, 0)).toBeNull()
    expect(failureRate(0, 0)).toBeNull()
  })

  it('compute rounded shares', () => {
    expect(onTimeShare(82, 18)).toBe(82)
    expect(failureRate(97, 3)).toBe(3)
  })
})

describe('deletionReasonRows', () => {
  it('sorts by count, keeps the API order on a tie, and gives each share of the answers', () => {
    const rows = deletionReasonRows([
      { reason: 'NO_LONGER_USED', count: 1 },
      { reason: 'GROUPS_FINISHED', count: 3 },
      { reason: 'TOO_COMPLICATED', count: 0 },
      { reason: 'MISSING_FEATURE', count: 1 },
      { reason: 'PRIVACY_CONCERN', count: 0 },
      { reason: 'OTHER', count: 1 },
    ])
    expect(rows.map(r => [r.reason, r.share])).toEqual([
      ['GROUPS_FINISHED', 50],
      ['NO_LONGER_USED', 17],
      ['MISSING_FEATURE', 17],
      ['OTHER', 17],
      ['TOO_COMPLICATED', 0],
      ['PRIVACY_CONCERN', 0],
    ])
    expect(rows[0].label).toBe('Mes groupes ou tontines sont terminés')
  })

  it('does not divide by zero when nobody answered', () => {
    expect(deletionReasonRows([{ reason: 'OTHER', count: 0 }])).toEqual([
      { reason: 'OTHER', label: 'Autre raison', count: 0, share: 0 },
    ])
  })
})

describe('funnelRows, sixth step', () => {
  it('labels the second settled round', () => {
    expect(funnelRows([{ key: 'second_round_settled', count: 3 }], 12)[0]).toMatchObject({ label: 'Deuxième tour soldé', percent: 25 })
  })
})

describe('retentionTile', () => {
  it('gives the pooled share and the raw count', () => {
    expect(retentionTile({ returned: 3, cohort_size: 4, cohorts: 6 })).toEqual({ value: '75 %', hint: '3 sur 4 inscrits' })
    expect(retentionTile({ returned: 0, cohort_size: 1, cohorts: 1 })).toEqual({ value: '0 %', hint: '0 sur 1 inscrit' })
  })

  it('shows a dash with the reason when nothing can be divided', () => {
    expect(retentionTile({ returned: 0, cohort_size: 0, cohorts: 0 })).toEqual({ value: '-', hint: 'Aucune semaine terminée pour l\'instant' })
    expect(retentionTile({ returned: 0, cohort_size: 0, cohorts: 3 })).toEqual({ value: '-', hint: 'Aucun inscrit dans les semaines terminées' })
  })
})

describe('liveTontinesTile', () => {
  it('gives live cycles out of the active ones', () => {
    expect(liveTontinesTile(2, 3, 35)).toEqual({ value: '67 %', hint: '2 sur 3 cycles actifs, un tour clos en 35 j' })
    expect(liveTontinesTile(0, 1, 35)).toEqual({ value: '0 %', hint: '0 sur 1 cycle actif, un tour clos en 35 j' })
  })

  it('shows a dash without an active cycle', () => {
    expect(liveTontinesTile(0, 0, 35)).toEqual({ value: '-', hint: 'Aucun cycle actif' })
  })
})

describe('cohortRows', () => {
  const week = (w: number, state: 'complete' | 'in_progress' | 'future', returned: number | null) => ({ week: w, state, returned })
  const cohorts: RetentionCohort[] = [
    { week_start: '2026-11-02', size: 4, weeks: [week(1, 'complete', 3), week(2, 'in_progress', 1), week(3, 'future', null)] },
    { week_start: '2026-11-09', size: 0, weeks: [week(1, 'in_progress', 0), week(2, 'future', null), week(3, 'future', null)] },
  ]

  it('puts the most recent signup week first, labelled by its Monday', () => {
    expect(cohortRows(cohorts).map(r => [r.weekStart, r.label])).toEqual([
      ['2026-11-09', '9 nov.'],
      ['2026-11-02', '2 nov.'],
    ])
  })

  it('shows shares, marks the week in progress and leaves future weeks blank', () => {
    const [, first] = cohortRows(cohorts)
    expect(first.cells).toEqual([
      { week: 1, state: 'complete', text: '75 %', percent: 75, title: '3 sur 4' },
      { week: 2, state: 'in_progress', text: '25 %', percent: 25, title: '1 sur 4, semaine en cours' },
      { week: 3, state: 'future', text: '', percent: null, title: '' },
    ])
  })

  it('shows a dash for a signup week without anyone', () => {
    const [empty] = cohortRows(cohorts)
    expect(empty.cells[0]).toEqual({ week: 1, state: 'in_progress', text: '-', percent: null, title: 'Aucun inscrit cette semaine-là' })
    expect(empty.cells[1].text).toBe('')
  })

  it('marks a week before tracking as not measured, never 0 %', () => {
    const [row] = cohortRows([{ week_start: '2026-10-05', size: 6, weeks: [{ week: 1, state: 'untracked', returned: null }] }])
    expect(row.cells[0]).toMatchObject({ state: 'untracked', text: 'n.m.', percent: null })
    expect(row.cells[0].title).toMatch(/^Non mesuré/)
  })
})

describe('trackedSinceText', () => {
  it('says since when activity is measured, or that it is not yet', () => {
    expect(trackedSinceText('2026-12-12')).toMatch(/^Activité mesurée depuis le 12 déc\. 2026 : /)
    expect(trackedSinceText(null)).toMatch(/pas encore mesurée/)
  })
})
