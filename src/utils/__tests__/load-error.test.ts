import { describe, expect, it } from 'vitest'

import { ApiError } from '@/services/api-client'

import { LIST_NOT_FOUND, loadErrorText, PAGE_NOT_FOUND } from '../load-error'

function apiError(status: number, message: string): ApiError {
  return new ApiError(status, 'ERR', message)
}

describe('loadErrorText', () => {
  it('says nothing without an error', () => {
    expect(loadErrorText(null)).toBeNull()
    expect(loadErrorText(undefined)).toBeNull()
  })

  it('points a 404 at the API address, never at a missing feature', () => {
    expect(loadErrorText(apiError(404, 'Cannot GET /api/v1/admin/payments'))).toBe(LIST_NOT_FOUND)
    expect(loadErrorText(apiError(404, 'x'), PAGE_NOT_FOUND)).toBe(PAGE_NOT_FOUND)
    expect(LIST_NOT_FOUND).not.toMatch(/GET|\/admin|pas encore/)
  })

  it('keeps the API sentence for any other answer', () => {
    expect(loadErrorText(apiError(403, 'Accès refusé.'))).toBe('Accès refusé.')
  })

  it('has a short fallback when there was no answer', () => {
    expect(loadErrorText(new TypeError('Failed to fetch'))).toBe('Chargement impossible.')
  })
})
