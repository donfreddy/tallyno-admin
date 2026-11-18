import { createPinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAuthStore } from '@/stores/auth'

const pinia = vi.hoisted(() => ({ instance: null as unknown }))
vi.mock('@/plugins/pinia/setup', async () => {
  const { createPinia: create } = await import('pinia')
  pinia.instance = create()
  return { default: pinia.instance }
})

const queryClient = vi.hoisted(() => ({ clear: vi.fn() }))
vi.mock('@/plugins/tanstack-vue-query/setup', () => ({ queryClient }))

const router = vi.hoisted(() => ({
  replace: vi.fn(),
  currentRoute: { value: { fullPath: '/payments?page=2', meta: {} as Record<string, unknown> } },
}))
vi.mock('@/router', () => ({ default: router }))

const { endSession } = await import('../session')

describe('endSession', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    router.currentRoute.value.meta = {}
    void createPinia
  })

  it('drops the token and the cache, then sends the tab to sign-in with where it was', async () => {
    const store = useAuthStore(pinia.instance as never)
    store.setSession('tok', '+237671842701')

    await endSession('expired')

    expect(store.token).toBeNull()
    expect(queryClient.clear).toHaveBeenCalled()
    expect(router.replace).toHaveBeenCalledWith({
      path: '/auth/sign-in',
      query: { redirect: '/payments?page=2', reason: 'expired' },
    })
  })

  it('does not navigate when already on a public page', async () => {
    router.currentRoute.value.meta = { public: true }

    await endSession('forbidden')

    expect(router.replace).not.toHaveBeenCalled()
  })
})
