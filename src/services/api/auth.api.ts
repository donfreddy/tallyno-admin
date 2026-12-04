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

export type PhoneCodeChannel = 'relay' | 'sms'

/**
 * Asks the API for a phone code. `relay`: the team got the code by mail and sends it to
 * the number by hand (while Firebase cannot send SMS). `sms`: nothing was done, Firebase
 * sends the SMS as usual.
 */
export async function requestPhoneCode(phone: string) {
  const { data } = await http.post<{ channel: PhoneCodeChannel }>('/auth/phone-code/request', {
    phone_number: phone,
  })
  return data.channel
}

/** Checks a relayed code; answers a Firebase custom token for the number. */
export async function verifyPhoneCode(phone: string, code: string) {
  const { data } = await http.post<{ custom_token: string }>('/auth/phone-code/verify', {
    phone_number: phone,
    code,
  })
  return data.custom_token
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
