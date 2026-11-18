import type { FetchOptions } from 'ofetch'

import { ofetch } from 'ofetch'

import type { ErrorEnvelope, ResponseMeta, SuccessEnvelope } from './types/response.type'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown
  /** API path of the request that failed (without the base URL). */
  readonly path?: string

  constructor(status: number, code: string, message: string, details?: unknown, path?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
    this.path = path
  }
}

export interface ApiResult<T> {
  data: T
  meta?: ResponseMeta
}

export interface ApiClientOptions {
  baseURL: string
  timeout?: number
  getToken: () => string | null
  /** Called when a request that carried a token comes back 401. */
  onUnauthorized: () => void
  /** Injected in tests. */
  fetchImpl?: typeof fetch
}

type RequestOptions = Pick<FetchOptions, 'method' | 'query' | 'body' | 'headers'>

function isErrorEnvelope(value: unknown): value is ErrorEnvelope {
  return typeof value === 'object'
    && value !== null
    && (value as ErrorEnvelope).status === 'error'
    && typeof (value as ErrorEnvelope).error?.code === 'string'
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Requête invalide.',
  401: 'Session expirée.',
  403: 'Accès refusé.',
  404: 'Ressource introuvable.',
  409: 'Cette action est en conflit avec l\'état actuel des données.',
  422: 'Données invalides.',
  429: 'Trop de requêtes, réessayez dans un instant.',
}

export function fallbackMessage(status: number): string {
  return FALLBACK_MESSAGES[status] ?? (status >= 500 ? 'Erreur du serveur, réessayez plus tard.' : `Erreur ${status}.`)
}

/** Maps anything thrown by ofetch to an ApiError carrying the API's own code and message. */
export function toApiError(error: unknown, path?: string): ApiError {
  if (error instanceof ApiError) {
    return error
  }
  const fetchError = error as { response?: { status: number }, data?: unknown, message?: string }
  const status = fetchError.response?.status
  if (status === undefined) {
    return new ApiError(0, 'NETWORK_ERROR', 'Impossible de joindre le serveur.', undefined, path)
  }
  if (isErrorEnvelope(fetchError.data)) {
    const { code, message, details } = fetchError.data.error
    return new ApiError(status, code, message, details, path)
  }
  // Not an envelope (an unhandled server error, a proxy page): never show ofetch's text, it carries the full URL.
  return new ApiError(status, 'HTTP_ERROR', fallbackMessage(status), undefined, path)
}

export function createApiClient(options: ApiClientOptions) {
  const client = ofetch.create(
    {
      baseURL: options.baseURL,
      timeout: options.timeout,
      // Retries belong to TanStack Query (reads only). A silent retry of a POST could confirm a payment twice.
      retry: 0,
    },
    { fetch: options.fetchImpl },
  )

  async function request<T>(path: string, init: RequestOptions = {}): Promise<ApiResult<T>> {
    const token = options.getToken()
    try {
      const body = await client<SuccessEnvelope<T> | undefined>(path, {
        ...init,
        headers: {
          // The API picks the language of its messages from this header only.
          'x-custom-lang': 'fr',
          ...init.headers,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      })
      // 204 No Content has no envelope.
      return { data: body?.data as T, meta: body?.meta }
    }
    catch (error) {
      const apiError = toApiError(error, path)
      if (apiError.status === 401 && token) {
        options.onUnauthorized()
      }
      throw apiError
    }
  }

  return {
    request,
    get: <T>(path: string, query?: RequestOptions['query']) => request<T>(path, { method: 'GET', query }),
    post: <T>(path: string, body?: RequestOptions['body'], headers?: RequestOptions['headers']) => request<T>(path, { method: 'POST', body, headers }),
    patch: <T>(path: string, body?: RequestOptions['body']) => request<T>(path, { method: 'PATCH', body }),
    delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  }
}

export type ApiClient = ReturnType<typeof createApiClient>
