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
  idTokenForCustomToken: vi.fn(),
  signOutFirebase: vi.fn(),
  firebaseErrorMessage: vi.fn(() => 'firebase error'),
}))
vi.mock('@/lib/firebase', () => firebase)

const authApi = vi.hoisted(() => ({
  verifyFirebase: vi.fn(),
  requestPhoneCode: vi.fn(),
  verifyPhoneCode: vi.fn(),
  assertAdmin: vi.fn(),
  logout: vi.fn(),
}))
vi.mock('@/services/api/auth.api', () => authApi)

const queryClient = vi.hoisted(() => ({ clear: vi.fn() }))
vi.mock('@/plugins/tanstack-vue-query/setup', () => ({ queryClient }))

const tabs = vi.hoisted(() => ({ announceLogout: vi.fn() }))
vi.mock('@/services/session', () => ({ tabSession: () => tabs }))

const { useAuth, signInErrorMessage, NOT_ADMIN_MESSAGE, CUSTOM_TOKEN_FAILED_MESSAGE } = await import('../use-auth')

const PHONE = '+237671842701'

describe('useAuth.verifyCode', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    router.currentRoute.value.query.redirect = '/vouchers'
    firebase.sendOtp.mockResolvedValue({ confirm: vi.fn() })
    firebase.confirmOtp.mockResolvedValue('firebase-id-token')
    authApi.requestPhoneCode.mockResolvedValue('sms')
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

  it('logout tells the other tabs before the session is revoked', async () => {
    await signIn()
    tabs.announceLogout.mockClear()
    authApi.logout.mockImplementation(async () => {
      expect(tabs.announceLogout).toHaveBeenCalledTimes(1)
    })

    await useAuth().logout()

    expect(tabs.announceLogout).toHaveBeenCalledTimes(1)
  })

  it('logout still clears the local session when the API is unreachable', async () => {
    await signIn()
    authApi.logout.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'down'))

    await useAuth().logout()

    expect(useAuthStore().token).toBeNull()
  })
})

describe('useAuth with the phone code relay', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    router.currentRoute.value.query.redirect = '/vouchers'
    authApi.requestPhoneCode.mockResolvedValue('relay')
    authApi.verifyPhoneCode.mockResolvedValue('custom-token')
    firebase.idTokenForCustomToken.mockResolvedValue('relay-id-token')
    firebase.sendOtp.mockResolvedValue({ confirm: vi.fn() })
    firebase.confirmOtp.mockResolvedValue('firebase-id-token')
    authApi.verifyFirebase.mockResolvedValue({ token: 'api-token', session: { id: 's', device_id: 'd' } })
    authApi.assertAdmin.mockResolvedValue({ id: 'u', phone: PHONE, role: 'SUPER_ADMIN', source: 'env', permissions: [], expires_at: null })
    authApi.logout.mockResolvedValue(undefined)
  })

  it('a relayed code asks nothing of Firebase SMS', async () => {
    const auth = useAuth()

    expect(await auth.requestCode(PHONE, 'btn')).toBe('relay')

    expect(authApi.requestPhoneCode).toHaveBeenCalledWith(PHONE)
    expect(firebase.sendOtp).not.toHaveBeenCalled()
    expect(auth.relayed.value).toBe(true)
  })

  it('signs in with the custom token, then opens the admin session as after an SMS', async () => {
    const auth = useAuth()
    await auth.requestCode(PHONE, 'btn')
    await auth.verifyCode(PHONE, '123456')

    expect(authApi.verifyPhoneCode).toHaveBeenCalledWith(PHONE, '123456')
    expect(firebase.idTokenForCustomToken).toHaveBeenCalledWith('custom-token')
    expect(firebase.confirmOtp).not.toHaveBeenCalled()
    expect(authApi.verifyFirebase).toHaveBeenCalledWith('relay-id-token')
    expect(firebase.signOutFirebase).toHaveBeenCalled()
    expect(useAuthStore().token).toBe('api-token')
    expect(router.replace).toHaveBeenCalledWith('/vouchers')
  })

  it('checks the code for the number it was asked for', async () => {
    const auth = useAuth()
    await auth.requestCode(PHONE, 'btn')
    await auth.verifyCode('+237699000000', '123456')

    expect(authApi.verifyPhoneCode).toHaveBeenCalledWith(PHONE, '123456')
  })

  it.each([
    ['the relay is off', new ApiError(409, 'PhoneCodeRelayOffError', 'off')],
    ['the mail did not leave', new ApiError(503, 'PhoneCodeUnavailableError', 'down')],
    ['a country codes are not relayed to', new ApiError(400, 'PhoneCodeCountryError', 'country')],
    ['the API is unreachable', new ApiError(0, 'NETWORK_ERROR', 'down')],
  ])('falls back to Firebase SMS when %s', async (_, error) => {
    authApi.requestPhoneCode.mockRejectedValue(error)
    const auth = useAuth()

    expect(await auth.requestCode(PHONE, 'btn')).toBe('sms')
    await auth.verifyCode(PHONE, '123456')

    expect(firebase.sendOtp).toHaveBeenCalledWith(PHONE, 'btn')
    expect(auth.relayed.value).toBe(false)
    expect(authApi.verifyPhoneCode).not.toHaveBeenCalled()
    expect(authApi.verifyFirebase).toHaveBeenCalledWith('firebase-id-token')
  })

  it('says so when the number asked for too many codes, without an SMS', async () => {
    authApi.requestPhoneCode.mockRejectedValue(new ApiError(429, 'PhoneCodeTooManyRequestsError', 'too many'))

    await expect(useAuth().requestCode(PHONE, 'btn')).rejects.toMatchObject({ status: 429 })

    expect(firebase.sendOtp).not.toHaveBeenCalled()
  })

  it('a wrong code can be typed again', async () => {
    authApi.verifyPhoneCode.mockRejectedValue(new ApiError(400, 'PhoneCodeWrongError', 'wrong'))
    const auth = useAuth()
    await auth.requestCode(PHONE, 'btn')

    await expect(auth.verifyCode(PHONE, '000000')).rejects.toMatchObject({ code: 'PhoneCodeWrongError' })

    expect(auth.needsNewCode.value).toBe(false)
    expect(authApi.verifyFirebase).not.toHaveBeenCalled()
  })

  it.each(['PhoneCodeExpiredError', 'PhoneCodeTooManyAttemptsError', 'PhoneCodeRelayOffError'])(
    'a code refused with %s is spent: a new one may be asked at once',
    async (code) => {
      authApi.verifyPhoneCode.mockRejectedValue(new ApiError(400, code, 'spent'))
      const auth = useAuth()
      await auth.requestCode(PHONE, 'btn')

      await expect(auth.verifyCode(PHONE, '123456')).rejects.toBeInstanceOf(ApiError)
      expect(auth.needsNewCode.value).toBe(true)

      // Asking again clears it.
      await auth.requestCode(PHONE, 'btn')
      expect(auth.needsNewCode.value).toBe(false)
    },
  )

  it('a right code that Firebase then refuses asks for a new code, and opens nothing', async () => {
    firebase.idTokenForCustomToken.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/network-request-failed' }))
    const auth = useAuth()
    await auth.requestCode(PHONE, 'btn')

    await expect(auth.verifyCode(PHONE, '123456')).rejects.toThrow(CUSTOM_TOKEN_FAILED_MESSAGE)

    expect(auth.needsNewCode.value).toBe(true)
    expect(firebase.signOutFirebase).toHaveBeenCalled()
    expect(authApi.verifyFirebase).not.toHaveBeenCalled()
    expect(useAuthStore().token).toBeNull()
  })

  it('a number that is not an admin is still refused after a relayed code', async () => {
    authApi.verifyFirebase.mockRejectedValue(new ApiError(403, 'FORBIDDEN', 'forbidden'))
    const auth = useAuth()
    await auth.requestCode(PHONE, 'btn')

    const error = await auth.verifyCode(PHONE, '123456').catch(e => e)

    expect(signInErrorMessage(error)).toBe(NOT_ADMIN_MESSAGE)
    expect(firebase.signOutFirebase).toHaveBeenCalled()
    expect(useAuthStore().token).toBeNull()
    expect(router.replace).not.toHaveBeenCalled()
  })
})

describe('signInErrorMessage', () => {
  it('words the relay refusals for an admin, not the API\'s app wording', () => {
    expect(signInErrorMessage(new ApiError(400, 'PhoneCodeWrongError', 'Ce code n\'est pas le bon.'))).toBe('Code incorrect. Vérifiez-le et réessayez.')
    expect(signInErrorMessage(new ApiError(400, 'PhoneCodeExpiredError', 'x'))).toContain('Demandez un nouveau code')
    expect(signInErrorMessage(new ApiError(429, 'PhoneCodeTooManyRequestsError', 'x'))).toContain('Réessayez dans une heure')
    expect(signInErrorMessage(new Error(CUSTOM_TOKEN_FAILED_MESSAGE))).toBe('firebase error')
  })

  it('explains a 403 as "not an admin", whatever the API wording', () => {
    expect(signInErrorMessage(new ApiError(403, 'X', 'Forbidden resource'))).toBe(NOT_ADMIN_MESSAGE)
  })

  it('shows the API message for other API errors and delegates the rest to Firebase', () => {
    expect(signInErrorMessage(new ApiError(429, 'THROTTLED', 'Trop de requêtes'))).toBe('Trop de requêtes')
    expect(signInErrorMessage(new Error('x'))).toBe('firebase error')
  })
})
