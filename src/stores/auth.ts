import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import type { AdminPermission, AdminRole } from '@/constants/permissions'

/**
 * Admin session. The API issues an opaque bearer token, so it lives in
 * sessionStorage (pinia persisted state), cleared when the tab closes. A new tab borrows it from
 * an open tab over a BroadcastChannel (services/tab-session.ts), never from disk.
 * Trade-off: readable by any script that runs on this origin (XSS). The sign-in page loads
 * Google reCAPTCHA through Firebase. vercel.json enforces a Content-Security-Policy: no inline
 * or evaluated script, and only the API and Google sign-in hosts can be reached.
 */
export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(null)
  const phone = ref<string | null>(null)
  // Who this session is and what it may do, as answered by GET /admin/me. Null until loaded.
  const role = ref<AdminRole | null>(null)
  const source = ref<'env' | 'db' | null>(null)
  const permissions = ref<string[]>([])
  const expiresAt = ref<string | null>(null)

  const isLogin = computed(() => token.value !== null)
  const hasIdentity = computed(() => role.value !== null)

  function setIdentity(me: { role: AdminRole, source: 'env' | 'db', permissions: string[], expires_at: string | null }) {
    role.value = me.role
    source.value = me.source
    permissions.value = me.permissions
    expiresAt.value = me.expires_at
  }

  /** The API decides: this only reads the list it sent. */
  function can(permission: AdminPermission): boolean {
    return permissions.value.includes(permission)
  }

  function setSession(newToken: string, newPhone: string) {
    token.value = newToken
    phone.value = newPhone
  }

  function clear() {
    token.value = null
    phone.value = null
    role.value = null
    source.value = null
    permissions.value = []
    expiresAt.value = null
  }

  return { token, phone, role, source, permissions, expiresAt, isLogin, hasIdentity, setSession, setIdentity, can, clear }
}, {
  persist: true,
})
