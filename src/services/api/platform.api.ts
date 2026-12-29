import { useQuery } from '@tanstack/vue-query'

import { http } from '../http'

export type AppPlatform = 'ANDROID' | 'IOS'

/** Active accounts whose last used device runs this build; platform and version are null for apps too old to say. */
export interface InstalledVersionRow {
  platform: AppPlatform | null
  version: string | null
  accounts: number
}

/** One tier of the Pass grid: cycles of up to `up_to` rounds (null on the open tier), its price in FCFA and its paid messages. */
export interface PassTier {
  up_to: number | null
  price: number
  messages: number
}

/** Read-only, whitelisted values of the platform configuration. Never a secret. */
export interface PlatformInfo {
  environment: string
  pricing_enforced: boolean
  payment_provider: string
  trial_days: number
  /** The public size grid, smallest tier first, and the end of the founders offer (tiers absent on an older API). */
  pass: { tiers?: PassTier[], founders_until?: string | null }
  free_max_tontine_or_collect: number
  /** The cap above is applied (off until the Pro is sold; absent on an older API). */
  free_tontine_cap?: boolean
  admin_session_ttl_hours: number
  api_version?: string
  /** Version policy of the mobile app (null when not configured): below min the app must update. */
  app_versions?: { android: { min: string | null, latest: string | null }, ios: { min: string | null, latest: string | null } }
  /** Installed builds of the accounts active in the window (absent on an older API). The rows add up to those accounts. */
  installed_versions?: { window_days: number, rows: InstalledVersionRow[] }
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
