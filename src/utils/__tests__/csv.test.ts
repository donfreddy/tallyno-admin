import { describe, expect, it, vi } from 'vitest'

import { collectPages, csvCell, csvDoualaTime, exportFlag, toCsv } from '../csv'

function page<T = number>(items: T[], hasNext: boolean, total = 0) {
  return { items, pagination: { current_page: 1, page_size: 100, total_items: total, total_pages: 0, has_next: hasNext, has_previous: false } }
}

describe('csvCell', () => {
  it('writes empty, numbers and plain text as they are', () => {
    expect(csvCell(null)).toBe('')
    expect(csvCell(undefined)).toBe('')
    expect(csvCell(2500)).toBe('2500')
    expect(csvCell('Awa Mbappé')).toBe('Awa Mbappé')
  })

  it('quotes a cell holding the separator, a quote or a line break', () => {
    expect(csvCell('a;b')).toBe('"a;b"')
    expect(csvCell('dit "oui"')).toBe('"dit ""oui"""')
    expect(csvCell('deux\nlignes')).toBe('"deux\nlignes"')
  })

  it('defuses a text a spreadsheet would run as a formula', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"')
    expect(csvCell('+1+1')).toBe('\'+1+1')
    expect(csvCell('-2')).toBe('\'-2')
    expect(csvCell('@SUM(A1)')).toBe('\'@SUM(A1)')
    expect(csvCell('\tcmd')).toBe('\'\tcmd')
  })

  it('leaves a masked phone readable', () => {
    expect(csvCell('+237******01')).toBe('+237******01')
  })
})

describe('toCsv', () => {
  it('opens in French Excel: byte order mark, semicolons, CRLF', () => {
    expect(toCsv(['Nom', 'Montant'], [['Awa', 2500], [null, 0]])).toBe('\uFEFFNom;Montant\r\nAwa;2500\r\n;0\r\n')
  })
})

describe('collectPages', () => {
  it('walks every page until there is no next one', async () => {
    const fetchPage = vi.fn()
      .mockResolvedValueOnce(page([1, 2], true))
      .mockResolvedValueOnce(page([3], false))
    await expect(collectPages(fetchPage)).resolves.toEqual({ items: [1, 2, 3], truncated: false, shifted: false })
    expect(fetchPage).toHaveBeenNthCalledWith(1, 1, 100)
    expect(fetchPage).toHaveBeenNthCalledWith(2, 2, 100)
  })

  it('stops at the cap and says the file is cut', async () => {
    const fetchPage = vi.fn().mockResolvedValue(page([1, 2, 3], true))
    await expect(collectPages(fetchPage, 5)).resolves.toEqual({ items: [1, 2, 3, 1, 2], truncated: true, shifted: false })
    expect(fetchPage).toHaveBeenCalledTimes(2)
  })

  it('is not cut when the list ends exactly at the cap', async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce(page([1, 2], true)).mockResolvedValueOnce(page([3, 4], false))
    await expect(collectPages(fetchPage, 4)).resolves.toEqual({ items: [1, 2, 3, 4], truncated: false, shifted: false })
  })

  it('stops on an empty page even if the API claims more', async () => {
    const fetchPage = vi.fn().mockResolvedValue(page([], true))
    await expect(collectPages(fetchPage)).resolves.toEqual({ items: [], truncated: false, shifted: false })
    expect(fetchPage).toHaveBeenCalledTimes(1)
  })

  it('keeps a row pushed onto the next page once, and says the list moved', async () => {
    const fetchPage = vi.fn()
      .mockResolvedValueOnce(page([{ id: 'a' }, { id: 'b' }], true, 3))
      // A payment arrived on top: b slid to page 2.
      .mockResolvedValueOnce(page([{ id: 'b' }, { id: 'c' }], false, 4))
    const out = await collectPages(fetchPage, 5000, (r: { id: string }) => r.id)
    expect(out).toEqual({ items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], truncated: false, shifted: true })
  })

  it('says the list moved when its total changed, even with no row seen twice', async () => {
    const fetchPage = vi.fn()
      .mockResolvedValueOnce(page([{ id: 'a' }, { id: 'b' }], true, 4))
      // A row of page 1 was confirmed meanwhile: d slid onto page 1 and is never seen.
      .mockResolvedValueOnce(page([{ id: 'e' }], false, 3))
    expect((await collectPages(fetchPage, 5000, (r: { id: string }) => r.id)).shifted).toBe(true)
  })

  it('a list that holds still is not reported', async () => {
    const fetchPage = vi.fn()
      .mockResolvedValueOnce(page([{ id: 'a' }], true, 2))
      .mockResolvedValueOnce(page([{ id: 'b' }], false, 2))
    expect((await collectPages(fetchPage, 5000, (r: { id: string }) => r.id)).shifted).toBe(false)
  })

  it('fails when a page fails', async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce(page([1], true)).mockRejectedValueOnce(new Error('down'))
    await expect(collectPages(fetchPage)).rejects.toThrow('down')
  })
})

describe('csvDoualaTime', () => {
  it('writes the Douala wall time: 23:30 UTC is 00:30 the next day', () => {
    expect(csvDoualaTime('2026-12-29T23:30:00.000Z')).toBe('2026-12-30 00:30')
    expect(csvDoualaTime('2026-06-15T10:05:59.999Z')).toBe('2026-06-15 11:05')
  })

  it('leaves an empty cell empty and an unreadable text as it is', () => {
    expect(csvDoualaTime(null)).toBeNull()
    expect(csvDoualaTime(undefined)).toBeNull()
    expect(csvDoualaTime('')).toBeNull()
    expect(csvDoualaTime('hier')).toBe('hier')
  })
})

describe('exportFlag', () => {
  it('marks page 1 only, so the API journals one export', () => {
    expect(exportFlag(1)).toEqual({ export: 'true' })
    expect(exportFlag(2)).toEqual({})
  })
})
