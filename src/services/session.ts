import pinia from '@/plugins/pinia/setup'
import { useAuthStore } from '@/stores/auth'

export type SessionEndReason = 'expired' | 'forbidden'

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
