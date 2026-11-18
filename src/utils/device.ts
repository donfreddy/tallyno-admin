const KEY = 'tallyno-admin-device-id'

/**
 * Identifier sent to the API as `device_id` (the API keeps one session per user and device
 * and rotates its token on every sign-in). It is per tab, like the token, so signing in
 * in a second tab cannot kill the session of the first one.
 * Falls back to a per-call id when storage is blocked.
 */
export function getDeviceId(): string {
  try {
    const existing = sessionStorage.getItem(KEY)
    if (existing) {
      return existing
    }
    const created = crypto.randomUUID()
    sessionStorage.setItem(KEY, created)
    return created
  }
  catch {
    return crypto.randomUUID()
  }
}

export const ADMIN_DEVICE_NAME = 'Admin web'
