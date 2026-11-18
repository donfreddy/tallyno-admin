import { useQuery } from '@tanstack/vue-query'

import { http } from '../http'

/** Read-only, whitelisted values of the platform configuration. Never a secret. */
export interface PlatformInfo {
  environment: string
  pricing_enforced: boolean
  payment_provider: string
  trial_days: number
  pass: { rate_permille: number, floor: number, step: number, cap: number }
  free_max_tontine_or_collect: number
  admin_session_ttl_hours: number
  api_version?: string
}

export function usePlatformQuery() {
  return useQuery({
    queryKey: ['admin', 'platform'],
    queryFn: async () => (await http.get<PlatformInfo>('/admin/platform')).data,
  })
}
