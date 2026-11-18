import { describe, expect, it, vi } from 'vitest'

vi.mock('@/plugins/pinia/setup', async () => {
  const { createPinia } = await import('pinia')
  return { default: createPinia() }
})
vi.mock('@/services/api/auth.api', () => ({ assertAdmin: vi.fn() }))

const { FORBIDDEN_PATH, resolvePermissionRedirect } = await import('../permission-guard')

describe('resolvePermissionRedirect', () => {
  it('lets a page without requirement through', () => {
    expect(resolvePermissionRedirect({ isPublic: false, requires: undefined, permissions: [] })).toBeUndefined()
  })

  it('lets public pages through', () => {
    expect(resolvePermissionRedirect({ isPublic: true, requires: 'admins.manage', permissions: [] })).toBeUndefined()
  })

  it('lets an admin who has the permission through', () => {
    expect(resolvePermissionRedirect({ isPublic: false, requires: 'payments.read', permissions: ['payments.read'] })).toBeUndefined()
  })

  it('sends an admin without the permission to the forbidden page', () => {
    expect(resolvePermissionRedirect({ isPublic: false, requires: 'admins.manage', permissions: ['payments.read'] })).toEqual({ path: FORBIDDEN_PATH })
  })

  it('denies when the permission list is empty', () => {
    expect(resolvePermissionRedirect({ isPublic: false, requires: 'users.read', permissions: [] })).toEqual({ path: FORBIDDEN_PATH })
  })
})
