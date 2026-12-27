import pinia from '@/plugins/pinia/setup'
import { useAuthStore } from '@/stores/auth'

import type { TabChannel, TabSession } from './tab-session'

import { createTabSession, TAB_SESSION_CHANNEL } from './tab-session'

/** `signed_out`: the admin signed out in another tab. */
export type SessionEndReason = 'expired' | 'forbidden' | 'signed_out'

let shared: TabSession | null = null

/** This tab's link to the other tabs of the admin, created on first use. */
export function tabSession(): TabSession {
  shared ??= createTabSession({
    channel: typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(TAB_SESSION_CHANNEL) as unknown as TabChannel,
    current: () => {
      const auth = useAuthStore(pinia)
      return auth.token && auth.phone ? { token: auth.token, phone: auth.phone } : null
    },
    onLogout: () => {
      void endSession('signed_out')
    },
  })
  return shared
}

/**
 * Ends the admin session locally: drops the token and every cached answer (they
 * belong to the previous admin), then sends the tab to sign-in.
 * Imports are lazy where they would create a cycle (router and query client both import this graph).
 */
export async function endSession(reason: SessionEndReason) {
  useAuthStore(pinia).clear()
  const [{ queryClient }, { default: router }] = await Promise.all([
    import('@/plugins/tanstack-vue-query/setup'),
    import('@/router'),
  ])
  queryClient.clear()
  const current = router.currentRoute.value
  if (current.meta.public !== true) {
    await router.replace({ path: '/auth/sign-in', query: { redirect: current.fullPath, reason } })
  }
}
