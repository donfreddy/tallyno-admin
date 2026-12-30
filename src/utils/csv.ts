import type { PaginationMeta } from '@/services/types/response.type'

/** Most rows one export collects: 50 pages of 100. Past that, narrow the list first. */
export const CSV_MAX_ROWS = 5000
const CSV_PAGE_SIZE = 100

export type CsvCell = string | number | null | undefined

// A masked phone (+237******01) starts with "+" but cannot run as a formula.
const MASKED_PHONE = /^\+\d+\*+\d*$/
const FORMULA_START = /^[=+\-@\t\r]/

/**
 * One cell, safe for Excel and LibreOffice: a text that a spreadsheet would run
 * as a formula (=, +, -, @, tab, carriage return) is prefixed with a quote, and
 * a cell holding the separator, a quote or a line break is quoted.
 */
export function csvCell(value: CsvCell): string {
  if (value === null || value === undefined) {
    return ''
  }
  if (typeof value === 'number') {
    return String(value)
  }
  const text = FORMULA_START.test(value) && !MASKED_PHONE.test(value) ? `'${value}` : value
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * A CSV file as French Excel opens it with a double click: semicolons, CRLF,
 * and a byte order mark so accents survive.
 */
export function toCsv(header: readonly string[], rows: readonly (readonly CsvCell[])[]): string {
  const lines = [header, ...rows].map(row => row.map(csvCell).join(';'))
  return `\uFEFF${lines.join('\r\n')}\r\n`
}

export interface CollectedRows<T> {
  items: T[]
  /** True when the list held more than CSV_MAX_ROWS rows: the file stops there. */
  truncated: boolean
  /**
   * True when the list's total changed between two pages (a row arrived or left meanwhile): a row
   * may be missing from the file. The rows seen twice are already kept once.
   */
  shifted: boolean
}

/**
 * Walks a paginated admin list, 100 rows at a time, up to CSV_MAX_ROWS. [keyOf] names a row: a
 * row pushed onto the next page by an arrival is kept once. The caller freezes what it can (an
 * upper date bound); a total that moves anyway is reported, never hidden.
 */
export async function collectPages<T>(
  fetchPage: (page: number, pageSize: number) => Promise<{ items: T[], pagination: PaginationMeta | undefined }>,
  maxRows = CSV_MAX_ROWS,
  keyOf?: (item: T) => string,
): Promise<CollectedRows<T>> {
  const items: T[] = []
  const seen = new Set<string>()
  let firstTotal: number | undefined
  let shifted = false
  for (let page = 1; ; page += 1) {
    const { items: batch, pagination } = await fetchPage(page, CSV_PAGE_SIZE)
    if (pagination) {
      firstTotal ??= pagination.total_items
      shifted ||= pagination.total_items !== firstTotal
    }
    for (const item of batch) {
      const key = keyOf?.(item)
      if (key !== undefined) {
        if (seen.has(key)) {
          shifted = true
          continue
        }
        seen.add(key)
      }
      items.push(item)
    }
    if (items.length >= maxRows) {
      return { items: items.slice(0, maxRows), truncated: items.length > maxRows || Boolean(pagination?.has_next), shifted }
    }
    if (!pagination?.has_next || batch.length === 0) {
      return { items, truncated: false, shifted }
    }
  }
}

/**
 * An instant as Douala reads it, for a CSV cell: `2026-12-30 00:30`. Douala is UTC+1 all year (no
 * summer time), so the shift is fixed. The admin works on Douala days: a UTC stamp would put an
 * action between midnight and 1 am on the day before.
 */
export function csvDoualaTime(iso: string | null | undefined): string | null {
  if (!iso) {
    return null
  }
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) {
    return iso
  }
  return new Date(ms + 3_600_000).toISOString().slice(0, 16).replace('T', ' ')
}

/** Sent with page 1 of an export only: the API journals the export once, not once per page. */
export function exportFlag(page: number): { export?: 'true' } {
  return page === 1 ? { export: 'true' } : {}
}

/** Day stamp for a file name, in the admin's time zone: 2026-12-27. */
export function fileDay(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Hands the file to the browser as a download. */
export function downloadCsv(filename: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  // Revoked on the next tick: some browsers start the download after click() returns.
  setTimeout(URL.revokeObjectURL, 0, url)
}
