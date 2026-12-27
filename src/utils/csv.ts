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
}

/** Walks a paginated admin list, 100 rows at a time, up to CSV_MAX_ROWS. */
export async function collectPages<T>(
  fetchPage: (page: number, pageSize: number) => Promise<{ items: T[], pagination: PaginationMeta | undefined }>,
  maxRows = CSV_MAX_ROWS,
): Promise<CollectedRows<T>> {
  const items: T[] = []
  for (let page = 1; ; page += 1) {
    const { items: batch, pagination } = await fetchPage(page, CSV_PAGE_SIZE)
    items.push(...batch)
    if (items.length >= maxRows) {
      return { items: items.slice(0, maxRows), truncated: items.length > maxRows || Boolean(pagination?.has_next) }
    }
    if (!pagination?.has_next || batch.length === 0) {
      return { items, truncated: false }
    }
  }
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
