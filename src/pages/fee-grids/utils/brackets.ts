import type { FeeBracket, FeeType } from '@/services/api/fees.api'

/** What the admin types: the lower bound is never typed, it follows the previous bracket. */
export interface BracketRow {
  /** Upper bound (inclusive). Empty on the last row: it has no upper bound. */
  max: number | null
  type: FeeType
  value: number
}

export const MAX_BRACKETS = 20
export const MAX_FIXED_FEE = 10_000_000
/** 10 %: above it the fee calculator no longer converges on the net amount a member asked to receive. */
export const MAX_BASIS_POINTS = 1000

/** Rows to the API shape: first bracket starts at 0, each next one at previous max + 1, the last is open ended. */
export function toBrackets(rows: BracketRow[]): Omit<FeeBracket, 'id'>[] {
  let min = 0
  return rows.map((row, index) => {
    const isLast = index === rows.length - 1
    const bracket = {
      min_amount: min,
      max_amount: isLast ? null : row.max,
      fee_type: row.type,
      fee_value: row.value,
    }
    min = (row.max ?? 0) + 1
    return bracket
  })
}

/** Same rules as the API (it re-checks everything): returns one message per problem, in reading order. */
export function validateRows(rows: BracketRow[]): string[] {
  const errors: string[] = []
  if (rows.length === 0) {
    return ['Ajoutez au moins une tranche.']
  }
  if (rows.length > MAX_BRACKETS) {
    errors.push(`${MAX_BRACKETS} tranches au maximum.`)
  }
  let previousMax = -1
  rows.forEach((row, index) => {
    const label = `Tranche ${index + 1}`
    const isLast = index === rows.length - 1
    if (!isLast) {
      if (row.max === null || !Number.isInteger(row.max)) {
        errors.push(`${label} : indiquez une borne haute entière.`)
      }
      else if (row.max < previousMax + 1) {
        errors.push(`${label} : la borne haute doit être au moins ${previousMax + 1}.`)
      }
      else {
        previousMax = row.max
      }
    }
    if (!Number.isInteger(row.value) || row.value < 0) {
      errors.push(`${label} : valeur entière positive requise.`)
    }
    else if (row.type === 'FIXED' && row.value > MAX_FIXED_FEE) {
      errors.push(`${label} : frais fixe de ${MAX_FIXED_FEE.toLocaleString('fr-FR')} au maximum.`)
    }
    else if (row.type === 'PERCENTAGE' && (row.value < 1 || row.value > MAX_BASIS_POINTS)) {
      errors.push(`${label} : pourcentage entre 0,01 % et ${formatBasisPoints(MAX_BASIS_POINTS)} (1 à ${MAX_BASIS_POINTS} points de base).`)
    }
  })
  if (errors.length === 0) {
    errors.push(...monotonicErrors(rows))
  }
  return errors
}

/**
 * Fee owed on `amount` for a bracket, rounded like the fee calculator and like the API check
 * (rounding down could miss a real drop of one unit).
 */
export function feeAt(row: Pick<BracketRow, 'type' | 'value'>, amount: number): number {
  return row.type === 'FIXED' ? row.value : Math.round((amount * row.value) / 10_000)
}

/**
 * The fee must never drop from one bracket to the next: the top of a bracket is compared with the
 * bottom of the following one. A grid that drops makes the "net amount" calculation show members a
 * wrong figure, so the API refuses it too.
 */
export function monotonicErrors(rows: BracketRow[]): string[] {
  const errors: string[] = []
  const brackets = toBrackets(rows)
  for (let i = 0; i < rows.length - 1; i++) {
    const top = feeAt(rows[i], brackets[i].max_amount ?? 0)
    const bottom = feeAt(rows[i + 1], brackets[i + 1].min_amount)
    if (top > bottom) {
      errors.push(`Tranche ${i + 2} : les frais ne peuvent pas baisser d'une tranche à l'autre (${top.toLocaleString('fr-FR')} en haut de la tranche ${i + 1}, ${bottom.toLocaleString('fr-FR')} au début de celle-ci).`)
    }
  }
  return errors
}

/** "150" basis points as "1,50 %". */
export function formatBasisPoints(bp: number): string {
  return `${(bp / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`
}

/** A picked local date and time as a UTC instant, or null when incomplete or invalid. */
export function localToIso(value: string): string | null {
  if (!value) {
    return null
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}
