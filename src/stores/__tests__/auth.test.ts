import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'

import { useAuthStore } from '../auth'

describe('auth store identity', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('starts without identity and answers no to every permission', () => {
    const store = useAuthStore()
    expect(store.hasIdentity).toBe(false)
    expect(store.can('users.read')).toBe(false)
  })

  it('reads the permission list the API sent', () => {
    const store = useAuthStore()
    store.setIdentity({ role: 'FINANCE', source: 'db', permissions: ['payments.read', 'payments.write'], expires_at: null })
    expect(store.hasIdentity).toBe(true)
    expect(store.can('payments.write')).toBe(true)
    expect(store.can('admins.manage')).toBe(false)
  })

  it('forgets the identity with the session', () => {
    const store = useAuthStore()
    store.setSession('tok', '+237671842701')
    store.setIdentity({ role: 'SUPPORT', source: 'db', permissions: ['users.read'], expires_at: '2026-12-01T00:00:00Z' })
    store.clear()
    expect(store.isLogin).toBe(false)
    expect(store.role).toBeNull()
    expect(store.permissions).toEqual([])
    expect(store.can('users.read')).toBe(false)
  })
})
