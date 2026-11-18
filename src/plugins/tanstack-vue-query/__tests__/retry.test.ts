import { describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/services/api-client'

vi.mock('@/plugins/pinia/setup', async () => {
  const { createPinia } = await import('pinia')
  return { default: createPinia() }
})

const { shouldRetry } = await import('../setup')

describe('shouldRetry', () => {
  it.each([400, 401, 403, 404, 409, 422, 429])('never retries an answer the API already gave (%i)', (status) => {
    expect(shouldRetry(0, new ApiError(status, 'X', 'x'))).toBe(false)
  })

  it('retries network failures and 5xx twice at most', () => {
    expect(shouldRetry(0, new ApiError(0, 'NETWORK_ERROR', 'x'))).toBe(true)
    expect(shouldRetry(1, new ApiError(503, 'X', 'x'))).toBe(true)
    expect(shouldRetry(2, new ApiError(503, 'X', 'x'))).toBe(false)
  })

  it('retries unknown errors like network ones', () => {
    expect(shouldRetry(0, new Error('boom'))).toBe(true)
  })
})
