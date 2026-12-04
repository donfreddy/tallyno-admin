import type { ConfirmationResult } from 'firebase/auth'

import { getApps, initializeApp } from 'firebase/app'
import { getAuth, RecaptchaVerifier, signInWithCustomToken, signInWithPhoneNumber, signOut } from 'firebase/auth'

import { FirebaseEnvSchema } from '@/validators/env.validator'

let verifier: RecaptchaVerifier | null = null

function getFirebaseAuth() {
  const parsed = FirebaseEnvSchema.safeParse(import.meta.env)
  if (!parsed.success) {
    throw new Error('Configuration Firebase manquante : renseigner les variables VITE_FIREBASE_* dans .env.')
  }
  const app = getApps()[0] ?? initializeApp({
    apiKey: parsed.data.VITE_FIREBASE_API_KEY,
    authDomain: parsed.data.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: parsed.data.VITE_FIREBASE_PROJECT_ID,
    appId: parsed.data.VITE_FIREBASE_APP_ID,
  })
  const auth = getAuth(app)
  auth.languageCode = 'fr'
  return auth
}

/** Sends the SMS code. `triggerId` is the id of the button that starts it (invisible reCAPTCHA). */
export async function sendOtp(phone: string, triggerId: string): Promise<ConfirmationResult> {
  const auth = getFirebaseAuth()
  resetRecaptcha()
  verifier = new RecaptchaVerifier(auth, triggerId, { size: 'invisible' })
  try {
    return await signInWithPhoneNumber(auth, phone, verifier)
  }
  catch (error) {
    resetRecaptcha()
    throw error
  }
}

/** Checks the code and returns a Firebase ID token to hand to the API. */
export async function confirmOtp(confirmation: ConfirmationResult, code: string): Promise<string> {
  const credential = await confirmation.confirm(code)
  return credential.user.getIdToken()
}

/**
 * Signs in with the custom token the API mints after a relayed code, and returns the ID
 * token to hand to the API, as after an SMS.
 */
export async function idTokenForCustomToken(customToken: string): Promise<string> {
  const credential = await signInWithCustomToken(getFirebaseAuth(), customToken)
  return credential.user.getIdToken()
}

/**
 * Firebase is only used to prove the phone number. Once the API session exists, drop the
 * Firebase user (persisted in IndexedDB by default) so a shared computer keeps nothing.
 */
export async function signOutFirebase() {
  try {
    await signOut(getFirebaseAuth())
  }
  catch {
    // Nothing to sign out, or Firebase is not configured.
  }
}

export function resetRecaptcha() {
  verifier?.clear()
  verifier = null
}

const MESSAGES: Record<string, string> = {
  'auth/invalid-phone-number': 'Numéro invalide. Utilisez le format international, par exemple +237 6XX XX XX XX.',
  'auth/missing-phone-number': 'Saisissez un numéro de téléphone.',
  'auth/too-many-requests': 'Trop de tentatives. Réessayez dans quelques minutes.',
  'auth/quota-exceeded': 'Quota de SMS dépassé. Réessayez plus tard.',
  'auth/invalid-verification-code': 'Code incorrect.',
  'auth/code-expired': 'Code expiré. Demandez un nouveau code.',
  'auth/captcha-check-failed': 'Vérification anti-robot échouée. Rechargez la page.',
  'auth/unauthorized-domain': 'Domaine non autorisé dans Firebase. Ajoutez-le dans Authentication, Settings, Authorized domains.',
  'auth/operation-not-allowed': 'La connexion par téléphone n\'est pas activée dans Firebase.',
  'auth/network-request-failed': 'Réseau indisponible.',
}

export function firebaseErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code
  if (code && MESSAGES[code]) {
    return MESSAGES[code]
  }
  return error instanceof Error ? error.message : 'Erreur de connexion inconnue.'
}
