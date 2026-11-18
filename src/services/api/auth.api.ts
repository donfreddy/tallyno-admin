import type { AdminRole } from '@/constants/permissions'

import { ADMIN_DEVICE_NAME, getDeviceId } from '@/utils/device'

import { http } from '../http'

export interface VerifyFirebaseResult {
  token: string
  session: { id: string, device_id: string }
}

/**
 * Exchanges a Firebase ID token for an API session token. The admin endpoint
 * answers 403 for a number that is not an admin BEFORE creating any account.
 */
export async function verifyFirebase(idToken: string) {
  const { data } = await http.post<VerifyFirebaseResult>('/admin/auth/verify-firebase', {
    id_token: idToken,
    device_id: getDeviceId(),
    device_name: ADMIN_DEVICE_NAME,
  })
  return data
}

export async function logout() {
  await http.delete<void>('/auth/session')
}

export interface AdminIdentity {
  id: string
  phone: string
  role: AdminRole
  /** 'env' for the bootstrap numbers of the API configuration, 'db' for a role granted in the admin. */
  source: 'env' | 'db'
  permissions: string[]
  expires_at: string | null
}

/** Who this session belongs to. 403 when the session is not an admin one. */
export async function assertAdmin() {
  const { data } = await http.get<AdminIdentity>('/admin/me')
  return data
}
