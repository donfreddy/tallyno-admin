import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/services/api-client'
import { useAuthStore } from '@/stores/auth'

const router = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  currentRoute: { value: { query: { redirect: '/vouchers' as unknown } } },
}))
vi.mock('vue-router', () => ({ useRouter: () => router }))

const firebase = vi.hoisted(() => ({
  sendOtp: vi.fn(),
  confirmOtp: vi.fn(),
  signOutFirebase: vi.fn(),
  firebaseErrorMessage: vi.fn(() => 'firebase error'),
}))
vi.mock('@/lib/firebase', () => firebase)

const authApi = vi.hoisted(() => ({
  verifyFirebase: vi.fn(),
  assertAdmin: vi.fn(),
  logout: vi.fn(),
}))
vi.mock('@/services/api/auth.api', () => authApi)

const queryClient = vi.hoisted(() => ({ clear: vi.fn() }))
vi.mock('@/plugins/tanstack-vue-query/setup', () => ({ queryClient }))

const { useAuth, signInErrorMessage, NOT_ADMIN_MESSAGE } = await import('../use-auth')

describe('useAuth.verifyCode', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    router.currentRoute.value.query.redirect = '/vouchers'
    firebase.sendOtp.mockResolvedValue({ confirm: vi.fn() })
    firebase.confirmOtp.mockResolvedValue('firebase-id-token')
    authApi.verifyFirebase.mockResolvedValue({ token: 'api-token', session: { id: 's', device_id: 'd' } })
    authApi.assertAdmin.mockResolvedValue({ id: 'u', phone: '+237671842701', role: 'SUPER_ADMIN', source: 'env', permissions: ['users.read'], expires_at: null })
    authApi.logout.mockResolvedValue(undefined)
  })

  async function signIn() {
    const auth = useAuth()
    await auth.requestCode('+237671842701', 'btn')
    await auth.verifyCode('+237671842701', '123456')
  }

  it('refuses a code before one was requested', async () => {
    await expect(useAuth().verifyCode('+237671842701', '123456')).rejects.toThrow()
    expect(authApi.verifyFirebase).not.toHaveBeenCalled()
  })

  it('opens the session, clears the previous admin\'s cache and goes to the requested page', async () => {
    await signIn()

    expect(useAuthStore().token).toBe('api-token')
    expect(useAuthStore().phone).toBe('+237671842701')
    expect(useAuthStore().role).toBe('SUPER_ADMIN')
    expect(useAuthStore().can('users.read')).toBe(true)
    expect(useAuthStore().can('payments.write')).toBe(false)
    expect(queryClient.clear).toHaveBeenCalled()
    expect(firebase.signOutFirebase).toHaveBeenCalled()
    expect(router.replace).toHaveBeenCalledWith('/vouchers')
  })

  it('ignores an unsafe redirect target', async () => {
    router.currentRoute.value.query.redirect = '//evil.example'

    await signIn()

    expect(router.replace).toHaveBeenCalledWith('/dashboard')
  })

  it('ends the API session it just opened when the number is not an admin', async () => {
    let tokenSeenByLogout: string | null = null
    authApi.logout.mockImplementation(async () => {
      tokenSeenByLogout = useAuthStore().token
    })
    authApi.assertAdmin.mockRejectedValue(new ApiError(403, 'FORBIDDEN', 'forbidden'))

    await expect(signIn()).rejects.toMatchObject({ status: 403 })

    // The revoke call must still carry the token, then the store is emptied.
    expect(tokenSeenByLogout).toBe('api-token')
    expect(useAuthStore().token).toBeNull()
    expect(router.replace).not.toHaveBeenCalled()
  })

  it('signs out of Firebase and stores nothing when the API exchange fails', async () => {
    authApi.verifyFirebase.mockRejectedValue(new ApiError(403, 'FORBIDDEN', 'forbidden'))

    await expect(signIn()).rejects.toMatchObject({ status: 403 })

    expect(firebase.signOutFirebase).toHaveBeenCalled()
    expect(useAuthStore().token).toBeNull()
    expect(queryClient.clear).not.toHaveBeenCalled()
  })

  it('logout revokes the session, empties the store and the cache, and returns to sign-in', async () => {
    await signIn()
    await useAuth().logout()

    expect(authApi.logout).toHaveBeenCalled()
    expect(useAuthStore().token).toBeNull()
    expect(router.push).toHaveBeenCalledWith({ path: '/auth/sign-in' })
  })

  it('logout still clears the local session when the API is unreachable', async () => {
    await signIn()
    authApi.logout.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'down'))

    await useAuth().logout()

    expect(useAuthStore().token).toBeNull()
  })
})

describe('signInErrorMessage', () => {
  it('explains a 403 as "not an admin", whatever the API wording', () => {
    expect(signInErrorMessage(new ApiError(403, 'X', 'Forbidden resource'))).toBe(NOT_ADMIN_MESSAGE)
  })

  it('shows the API message for other API errors and delegates the rest to Firebase', () => {
    expect(signInErrorMessage(new ApiError(429, 'THROTTLED', 'Trop de requêtes'))).toBe('Trop de requêtes')
    expect(signInErrorMessage(new Error('x'))).toBe('firebase error')
  })
})
