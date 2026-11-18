/**
 * Envelope returned by tallyno-api (see ApiResponseInterceptor).
 * Keys are snake_case on the wire; bodies sent to the API may also be
 * snake_case (the API camelizes them).
 */
export interface PaginationMeta {
  current_page: number
  page_size: number
  total_items: number
  total_pages: number
  has_next: boolean
  has_previous: boolean
}

export interface ResponseMeta {
  pagination?: PaginationMeta
}

export interface SuccessEnvelope<T> {
  status: 'success'
  data: T
  meta?: ResponseMeta
}

export interface ErrorEnvelope {
  status: 'error'
  error: {
    code: string
    message: string
    details?: unknown
  }
}

export interface Page<T> {
  items: T[]
  pagination?: PaginationMeta
}

export interface PageQuery {
  page?: number
  page_size?: number
}
