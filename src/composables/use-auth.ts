import type { ConfirmationResult } from 'firebase/auth'

import { confirmOtp, firebaseErrorMessage, sendOtp, signOutFirebase } from '@/lib/firebase'
import { queryClient } from '@/plugins/tanstack-vue-query/setup'
import { safeRedirect, SIGN_IN_PATH } from '@/router/guard/auth-redirect'
import { ApiError } from '@/services/api-client'
import { logout as apiLogout, assertAdmin, verifyFirebase } from '@/services/api/auth.api'
import { useAuthStore } from '@/stores/auth'

export const NOT_ADMIN_MESSAGE = 'Ce numéro n\'a pas accès à l\'administration.'

/** Message to show an admin for anything thrown during sign-in. */
export function signInErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.status === 403 ? NOT_ADMIN_MESSAGE : error.message
  }
  return firebaseErrorMessage(error)
}

export function useAuth() {
  const router = useRouter()
  const authStore = useAuthStore()

  let confirmation: ConfirmationResult | null = null

  /** Step 1: sends the SMS code. `triggerId` is the button that starts it. */
  async function requestCode(phone: string, triggerId: string) {
    confirmation = await sendOtp(phone, triggerId)
  }

  /** Step 2: checks the code, opens the API session, and proves the number is an admin. */
  async function verifyCode(phone: string, code: string) {
    if (!confirmation) {
      throw new Error('Demandez d\'abord un code.')
    }
    const idToken = await confirmOtp(confirmation, code)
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
    confirmation = null
    await router.replace(safeRedirect(router.currentRoute.value.query.redirect))
  }

  async function logout() {
    await apiLogout().catch(() => {})
    authStore.clear()
    queryClient.clear()
    await router.push({ path: SIGN_IN_PATH })
  }

  return { requestCode, verifyCode, logout }
}
