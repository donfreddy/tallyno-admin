import type { Router } from 'vue-router'

import { createPinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAuthStore } from '@/stores/auth'

const pinia = vi.hoisted(() => ({ instance: null as unknown }))
vi.mock('@/plugins/pinia/setup', async () => {
  const { createPinia: create } = await import('pinia')
  pinia.instance = create()
  return { default: pinia.instance }
})

const tabs = vi.hoisted(() => ({ ask: vi.fn() }))
vi.mock('@/services/session', () => ({ tabSession: () => tabs }))

const { setupAuthGuard } = await import('../auth-guard')

type Guard = (to: { path: string, fullPath: string, query: Record<string, unknown>, meta: Record<string, unknown> }) => Promise<unknown>

function installGuard(): Guard {
  let guard: Guard | null = null
  setupAuthGuard({
    beforeEach: (fn: Guard) => {
      guard = fn
    },
  } as unknown as Router)
  return guard!
}

const page = (fullPath: string, meta: Record<string, unknown> = {}) => ({ path: fullPath.split('?')[0], fullPath, query: {}, meta })

describe('auth guard with the session of another tab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore(pinia.instance as never).clear()
    void createPinia
  })

  it('a new tab lands on the page it was opened on when an open tab lends its session', async () => {
    tabs.ask.mockResolvedValue({ token: 'tok', phone: '+237671842701' })
    const guard = installGuard()

    expect(await guard(page('/users/u1?tab=messages'))).toBeUndefined()
    const store = useAuthStore(pinia.instance as never)
    expect(store.token).toBe('tok')
    expect(store.phone).toBe('+237671842701')
  })

  it('without another tab, sign-in is asked, with the page kept for after', async () => {
    tabs.ask.mockResolvedValue(null)
    const guard = installGuard()

    expect(await guard(page('/users/u1'))).toEqual({ path: '/auth/sign-in', query: { redirect: '/users/u1' } })
  })

  it('does not ask when the tab already has its session, or for a public page', async () => {
    const guard = installGuard()
    await guard(page('/auth/sign-in', { public: true }))
    useAuthStore(pinia.instance as never).setSession('mine', '+237671842701')
    await guard(page('/dashboard'))

    expect(tabs.ask).not.toHaveBeenCalled()
    expect(useAuthStore(pinia.instance as never).token).toBe('mine')
  })
})
