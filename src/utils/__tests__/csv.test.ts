import { describe, expect, it, vi } from 'vitest'

import { collectPages, csvCell, toCsv } from '../csv'

function page(items: number[], hasNext: boolean) {
  return { items, pagination: { current_page: 1, page_size: 100, total_items: 0, total_pages: 0, has_next: hasNext, has_previous: false } }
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
    await expect(collectPages(fetchPage)).resolves.toEqual({ items: [1, 2, 3], truncated: false })
    expect(fetchPage).toHaveBeenNthCalledWith(1, 1, 100)
    expect(fetchPage).toHaveBeenNthCalledWith(2, 2, 100)
  })

  it('stops at the cap and says the file is cut', async () => {
    const fetchPage = vi.fn().mockResolvedValue(page([1, 2, 3], true))
    await expect(collectPages(fetchPage, 5)).resolves.toEqual({ items: [1, 2, 3, 1, 2], truncated: true })
    expect(fetchPage).toHaveBeenCalledTimes(2)
  })

  it('is not cut when the list ends exactly at the cap', async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce(page([1, 2], true)).mockResolvedValueOnce(page([3, 4], false))
    await expect(collectPages(fetchPage, 4)).resolves.toEqual({ items: [1, 2, 3, 4], truncated: false })
  })

  it('stops on an empty page even if the API claims more', async () => {
    const fetchPage = vi.fn().mockResolvedValue(page([], true))
    await expect(collectPages(fetchPage)).resolves.toEqual({ items: [], truncated: false })
    expect(fetchPage).toHaveBeenCalledTimes(1)
  })

  it('fails when a page fails', async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce(page([1], true)).mockRejectedValueOnce(new Error('down'))
    await expect(collectPages(fetchPage)).rejects.toThrow('down')
  })
})
