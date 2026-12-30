import { toast } from 'vue-sonner'

import type { PaginationMeta } from '@/services/types/response.type'
import type { CsvCell } from '@/utils/csv'

import { ApiError } from '@/services/api-client'
import { collectPages, CSV_MAX_ROWS, downloadCsv, fileDay, toCsv } from '@/utils/csv'
import { count } from '@/utils/format'

export interface CsvExportJob<T> {
  /** File name without the date and extension, e.g. "paiements-a-confirmer". */
  name: string
  fetchPage: (page: number, pageSize: number) => Promise<{ items: T[], pagination: PaginationMeta | undefined }>
  toRows: (items: T[]) => { header: string[], rows: CsvCell[][] }
  /** Names a row, so a row seen on two pages (the list moved) is written once. */
  keyOf?: (item: T) => string
}

/** Exports a paginated admin list as CSV, from the browser, with the list's current filters. */
export function useCsvExport() {
  const exporting = ref(false)

  async function run<T>(job: CsvExportJob<T>): Promise<void> {
    if (exporting.value) {
      return
    }
    exporting.value = true
    try {
      const { items, truncated, shifted } = await collectPages(job.fetchPage, CSV_MAX_ROWS, job.keyOf)
      if (!items.length) {
        toast.info('Rien à exporter.')
        return
      }
      const { header, rows } = job.toRows(items)
      downloadCsv(`${job.name}-${fileDay()}.csv`, toCsv(header, rows))
      if (truncated) {
        toast.warning(`Fichier limité aux ${count(CSV_MAX_ROWS, 'première ligne', 'premières lignes')}. Resserrez la liste pour la suite.`, { duration: 15000 })
      }
      else if (shifted) {
        toast.warning(`${count(items.length, 'ligne')} dans le fichier, mais la liste a changé pendant l'export : une ligne peut manquer. Relancez-le pour un fichier à jour.`, { duration: 15000 })
      }
      else {
        toast.success(`${count(items.length, 'ligne')} dans le fichier.`)
      }
    }
    catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Export impossible.')
    }
    finally {
      exporting.value = false
    }
  }

  return { exporting, run }
}
