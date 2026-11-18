import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

/**
 * Admin session. The API issues an opaque bearer token, so it lives in
 * sessionStorage (pinia persisted state), cleared when the tab closes.
 * Trade-off: readable by any script that runs on this origin (XSS). The sign-in page loads
 * Google reCAPTCHA through Firebase. vercel.json ships a Content-Security-Policy in
 * report-only mode: switch it to enforcing once a real sign-in shows no violations.
 */
export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(null)
  const phone = ref<string | null>(null)

  const isLogin = computed(() => token.value !== null)

  function setSession(newToken: string, newPhone: string) {
    token.value = newToken
    phone.value = newPhone
  }

  function clear() {
    token.value = null
    phone.value = null
  }

  return { token, phone, isLogin, setSession, clear }
}, {
  persist: true,
})
