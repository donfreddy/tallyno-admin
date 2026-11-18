import { describe, expect, it, vi } from 'vitest'

import { ApiError, createApiClient } from '../api-client'

function jsonResponse(body: unknown, status = 200) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function makeClient(response: Response | Error, token: string | null = 'tok') {
  const fetchImpl = vi.fn(async () => {
    if (response instanceof Error) {
      throw response
    }
    return response
  }) as unknown as typeof fetch
  const onUnauthorized = vi.fn()
  const client = createApiClient({ baseURL: 'https://api.test/api/v1', getToken: () => token, onUnauthorized, fetchImpl })
  return { client, fetchImpl: fetchImpl as unknown as ReturnType<typeof vi.fn>, onUnauthorized }
}

describe('createApiClient', () => {
  it('unwraps data and pagination meta from the success envelope', async () => {
    const pagination = { current_page: 1, page_size: 20, total_items: 1, total_pages: 1, has_next: false, has_previous: false }
    const { client } = makeClient(jsonResponse({ status: 'success', data: [{ id: 'a' }], meta: { pagination } }))

    const result = await client.get<{ id: string }[]>('/admin/payments')

    expect(result.data).toEqual([{ id: 'a' }])
    expect(result.meta?.pagination).toEqual(pagination)
  })

  it('sends the bearer token and the query string', async () => {
    const { client, fetchImpl } = makeClient(jsonResponse({ status: 'success', data: null }))

    await client.get('/admin/payments', { status: 'PENDING', page: 2 })

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.test/api/v1/admin/payments?status=PENDING&page=2')
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer tok')
  })

  it('omits Authorization when there is no token', async () => {
    const { client, fetchImpl } = makeClient(jsonResponse({ status: 'success', data: null }), null)

    await client.get('/health')

    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(new Headers(init.headers).has('authorization')).toBe(false)
  })

  it('handles 204 No Content without an envelope', async () => {
    const { client } = makeClient(new Response(null, { status: 204 }))

    const result = await client.delete('/auth/session')

    expect(result.data).toBeUndefined()
  })

  it('maps an error envelope to an ApiError carrying the API code and message', async () => {
    const { client } = makeClient(jsonResponse({ status: 'error', error: { code: 'VOUCHER_EXPIRED', message: 'Code expiré' } }, 422))

    await expect(client.post('/admin/vouchers/preview', {})).rejects.toMatchObject({
      name: 'ApiError',
      status: 422,
      code: 'VOUCHER_EXPIRED',
      message: 'Code expiré',
    })
  })

  it('maps a network failure to status 0', async () => {
    const { client } = makeClient(new TypeError('Failed to fetch'))

    const error = await client.get('/x').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR' })
  })

  it('calls onUnauthorized on 401 only when a token was sent', async () => {
    const unauthorized = jsonResponse({ status: 'error', error: { code: 'UNAUTHORIZED', message: 'no' } }, 401)
    const withToken = makeClient(unauthorized, 'tok')
    await withToken.client.get('/x').catch(() => {})
    expect(withToken.onUnauthorized).toHaveBeenCalledTimes(1)

    const withoutToken = makeClient(jsonResponse({ status: 'error', error: { code: 'UNAUTHORIZED', message: 'no' } }, 401), null)
    await withoutToken.client.get('/x').catch(() => {})
    expect(withoutToken.onUnauthorized).not.toHaveBeenCalled()
  })

  it('does not retry a failing request (a POST must never run twice)', async () => {
    const { client, fetchImpl } = makeClient(jsonResponse({ status: 'error', error: { code: 'X', message: 'boom' } }, 503))

    await client.post('/admin/payments/1/confirm').catch(() => {})

    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('never exposes ofetch text (it contains the URL) for a non-envelope server error', async () => {
    const { client } = makeClient(new Response('<html>Internal Server Error</html>', { status: 500, headers: { 'content-type': 'text/html' } }))

    const error = await client.post('/admin/vouchers', {}).then(() => null, (e: unknown) => e as ApiError)

    expect(error).toMatchObject({ status: 500, code: 'HTTP_ERROR', message: 'Erreur du serveur, réessayez plus tard.' })
    expect(error?.message).not.toContain('api.test')
  })

  it('asks the API for French messages', async () => {
    const { client, fetchImpl } = makeClient(jsonResponse({ status: 'success', data: null }))

    await client.get('/x')

    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(new Headers(init.headers).get('x-custom-lang')).toBe('fr')
  })

  it('records the API path on an error so callers can tell which request failed', async () => {
    const { client } = makeClient(jsonResponse({ status: 'error', error: { code: 'FORBIDDEN', message: 'no' } }, 403))

    const error = await client.get('/admin/me').then(() => null, (e: unknown) => e as ApiError)

    expect(error).toMatchObject({ status: 403, path: '/admin/me' })
  })
})
