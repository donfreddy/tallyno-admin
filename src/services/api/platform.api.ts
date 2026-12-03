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
  /** Version policy of the mobile app (null when not configured): below min the app must update. */
  app_versions?: { android: { min: string | null, latest: string | null }, ios: { min: string | null, latest: string | null } }
  /** Message channels switched on by the server env (absent on an older API). */
  switches?: {
    sms: { enabled: boolean, provider: string }
    whatsapp: { enabled: boolean }
    /** Phone codes mailed to the team and sent on by hand, while Firebase SMS is down. */
    phone_relay: { enabled: boolean }
  }
}

export function usePlatformQuery() {
  return useQuery({
    queryKey: ['admin', 'platform'],
    queryFn: async () => (await http.get<PlatformInfo>('/admin/platform')).data,
  })
}
