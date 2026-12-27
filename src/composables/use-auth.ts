import type { ConfirmationResult } from 'firebase/auth'

import { readonly, ref } from 'vue'

import type { PhoneCodeChannel } from '@/services/api/auth.api'

import { confirmOtp, firebaseErrorMessage, idTokenForCustomToken, sendOtp, signOutFirebase } from '@/lib/firebase'
import { queryClient } from '@/plugins/tanstack-vue-query/setup'
import { safeRedirect, SIGN_IN_PATH } from '@/router/guard/auth-redirect'
import { ApiError } from '@/services/api-client'
import { logout as apiLogout, assertAdmin, requestPhoneCode, verifyFirebase, verifyPhoneCode } from '@/services/api/auth.api'
import { tabSession } from '@/services/session'
import { useAuthStore } from '@/stores/auth'

export const NOT_ADMIN_MESSAGE = 'Ce numéro n\'a pas accès à l\'administration.'

export const CUSTOM_TOKEN_FAILED_MESSAGE = 'Le code est bon, mais la connexion a échoué. Demandez un nouveau code.'

/** The API's own wording speaks to app users ("tu"): the admin says "vous". */
const PHONE_CODE_MESSAGES: Record<string, string> = {
  PhoneCodeWrongError: 'Code incorrect. Vérifiez-le et réessayez.',
  PhoneCodeExpiredError: 'Ce code n\'est plus valable. Demandez un nouveau code.',
  PhoneCodeTooManyAttemptsError: 'Trop d\'essais. Demandez un nouveau code.',
  PhoneCodeTooManyRequestsError: 'Trop de demandes de code pour ce numéro. Réessayez dans une heure.',
  PhoneCodeRelayOffError: 'Les codes sont de nouveau envoyés par SMS. Demandez un nouveau code.',
}

/** API refusals after which a relayed code can never work: a new one may be asked at once. */
const SPENT_CODES = new Set(['PhoneCodeExpiredError', 'PhoneCodeTooManyAttemptsError', 'PhoneCodeRelayOffError'])

/** Message to show an admin for anything thrown during sign-in. */
export function signInErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) {
      return NOT_ADMIN_MESSAGE
    }
    return PHONE_CODE_MESSAGES[error.code] ?? error.message
  }
  return firebaseErrorMessage(error)
}

/** The code waiting to be typed: a Firebase SMS, or a code the team relays by hand. */
type PendingCode
  = | { channel: 'sms', confirmation: ConfirmationResult }
    | { channel: 'relay', phone: string }

export function useAuth() {
  const router = useRouter()
  const authStore = useAuthStore()

  let pending: PendingCode | null = null

  /** The last code was relayed by the team: it takes minutes to arrive. */
  const relayed = ref(false)

  /** The relayed code is spent (expired, too many tries, already used): ask a new one at once. */
  const needsNewCode = ref(false)

  /**
   * Step 1: asks for the code, relayed by the team while the API says so, by Firebase SMS
   * otherwise. `triggerId` is the button that starts it (invisible reCAPTCHA).
   */
  async function requestCode(phone: string, triggerId: string): Promise<PhoneCodeChannel> {
    pending = null
    needsNewCode.value = false
    if (await relayChannel(phone) === 'relay') {
      pending = { channel: 'relay', phone }
      relayed.value = true
      return 'relay'
    }
    relayed.value = false
    pending = { channel: 'sms', confirmation: await sendOtp(phone, triggerId) }
    return 'sms'
  }

  /** The relay when it is on; Firebase whenever the relay cannot help (off, mail down, other country). */
  async function relayChannel(phone: string): Promise<PhoneCodeChannel> {
    try {
      return await requestPhoneCode(phone)
    }
    catch (error) {
      // Too many codes asked: say so rather than hide it behind an SMS that may not come.
      if (error instanceof ApiError && error.status === 429) {
        throw error
      }
      return 'sms'
    }
  }

  /** Checks a relayed code with the API, then turns its custom token into a Firebase ID token. */
  async function relayedIdToken(phone: string, code: string): Promise<string> {
    let customToken: string
    try {
      customToken = await verifyPhoneCode(phone, code)
    }
    catch (error) {
      if (error instanceof ApiError && SPENT_CODES.has(error.code)) {
        needsNewCode.value = true
      }
      throw error
    }
    // The API took the code: it cannot be checked twice.
    needsNewCode.value = true
    try {
      return await idTokenForCustomToken(customToken)
    }
    catch {
      await signOutFirebase()
      throw new Error(CUSTOM_TOKEN_FAILED_MESSAGE)
    }
  }

  /** Step 2: checks the code, opens the API session, and proves the number is an admin. */
  async function verifyCode(phone: string, code: string) {
    if (!pending) {
      throw new Error('Demandez d\'abord un code.')
    }
    const idToken = pending.channel === 'relay'
      ? await relayedIdToken(pending.phone, code)
      : await confirmOtp(pending.confirmation, code)
    let session
    try {
      session = await verifyFirebase(idToken)
    }
    finally {
      // Firebase only proved the number: do not leave its user signed in on this computer.
      await signOutFirebase()
    }
    // Whatever is cached belongs to a previous admin.
    queryClient.clear()
    authStore.setSession(session.token, phone)
    try {
      authStore.setIdentity(await assertAdmin())
    }
    catch (error) {
      // Not an admin: end the session we just opened so it does not linger.
      await apiLogout().catch(() => {})
      authStore.clear()
      throw error
    }
    pending = null
    needsNewCode.value = false
    await router.replace(safeRedirect(router.currentRoute.value.query.redirect))
  }

  async function logout() {
    // Every open tab signs out with this one.
    tabSession().announceLogout()
    await apiLogout().catch(() => {})
    authStore.clear()
    queryClient.clear()
    await router.push({ path: SIGN_IN_PATH })
  }

  return { requestCode, verifyCode, logout, relayed: readonly(relayed), needsNewCode: readonly(needsNewCode) }
}
