import { API_BASE_URL, API_TIMEOUT } from '@/constants/app-config'
import pinia from '@/plugins/pinia/setup'
import { useAuthStore } from '@/stores/auth'

import { createApiClient } from './api-client'
import { endSession } from './session'

/**
 * App-wide API client: reads the bearer token from the auth store and signs the
 * admin out when the API says the session is gone.
 */
export const http = createApiClient({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  getToken: () => useAuthStore(pinia).token,
  onUnauthorized: () => void endSession('expired'),
})
