import type { App } from 'vue'

import { MutationCache, QueryCache, QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

import pinia from '@/plugins/pinia/setup'
import { ApiError } from '@/services/api-client'
import { useAuthStore } from '@/stores/auth'

/** Never retry an answer the API already gave (403, 404, 422...); retry only network and 5xx. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    return false
  }
  return failureCount < 2
}

/**
 * A 403 on a request that carried a token means this session is not (or no longer) an admin:
 * end it instead of leaving a usable shell full of error rows.
 * Revisit when admin roles exist, a per-permission 403 must not log anyone out.
 */
function onApiError(error: unknown) {
  if (error instanceof ApiError && error.status === 403 && useAuthStore(pinia).token) {
    void import('@/services/session').then(({ endSession }) => endSession('forbidden'))
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: onApiError }),
  mutationCache: new MutationCache({ onError: onApiError }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: shouldRetry,
    },
  },
})

export function setupTanstackVueQuery(app: App) {
  app.use(VueQueryPlugin, {
    enableDevtoolsV6Plugin: true,
    queryClient,
  })
}
