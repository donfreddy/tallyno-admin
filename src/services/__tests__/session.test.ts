import { createPinia } from 'pinia'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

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

const { endSession, tabSession } = await import('../session')
const { TAB_SESSION_CHANNEL } = await import('../tab-session')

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

describe('tabSession', () => {
  const others: BroadcastChannel[] = []
  const otherTab = () => {
    const channel = new BroadcastChannel(TAB_SESSION_CHANNEL)
    others.push(channel)
    return channel
  }
  afterAll(() => {
    others.forEach(c => c.close())
    tabSession().close()
  })

  it('lends this tab\'s session to a tab that asks', async () => {
    useAuthStore(pinia.instance as never).setSession('tok', '+237671842701')
    tabSession()
    const other = otherTab()
    const answer = new Promise(resolve => other.addEventListener('message', e => resolve(e.data)))

    other.postMessage({ type: 'ask' })

    expect(await answer).toEqual({ type: 'give', session: { token: 'tok', phone: '+237671842701' } })
  })

  it('a sign-out in another tab ends this one, saying why', async () => {
    const store = useAuthStore(pinia.instance as never)
    store.setSession('tok', '+237671842701')
    router.currentRoute.value.meta = {}
    tabSession()

    otherTab().postMessage({ type: 'logout' })

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith({
      path: '/auth/sign-in',
      query: { redirect: '/payments?page=2', reason: 'signed_out' },
    }))
    expect(store.token).toBeNull()
  })
})
