import type { MaybeRefOrGetter } from 'vue'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import type { AdminRole } from '@/constants/permissions'

import { ADMIN_REASON_HEADER, toHeaderValue } from '@/utils/admin-reason'

import type { PaginationMeta } from '../types/response.type'
import type { CountryCode } from './stats.api'

import { http } from '../http'

export type UserPlan = 'FREE' | 'PRO'
export type UserSort = 'created_at:desc' | 'created_at:asc' | 'last_seen:desc'

/** Item of GET /admin/users. Phones are masked by the API; a deleted account has no name and no phone. */
export interface AdminUserListItem {
  id: string
  name: string | null
  phone_masked: string | null
  country_code: CountryCode | null
  plan: UserPlan
  groups_count: number
  created_at: string
  last_seen_at: string | null
  deleted_at: string | null
  suspended_at?: string | null
  /** Short code the person reads out to support (8 hexadecimal characters). */
  support_code?: string
}

export interface UsersQuery {
  q?: string
  country?: CountryCode
  plan?: UserPlan
  deleted?: boolean
  sort: UserSort
  page: number
  page_size: number
}

export interface UsersPage {
  items: AdminUserListItem[]
  pagination: PaginationMeta | undefined
}

export interface AdminUserDetail {
  id: string
  name: string | null
  phone_masked: string | null
  country_code: CountryCode | null
  preferred_language: string
  created_at: string
  deleted_at: string | null
  /** Set while the account is suspended: sign-in is refused and sessions were closed. */
  suspended_at?: string | null
  /** Admin role granted to this user, if any. */
  admin_role?: AdminRole | null
  support_code?: string
  referral_code: string | null
  referred_by: { id: string, name: string | null } | null
  subscription: { plan: UserPlan, status: string, expires_at: string | null } | null
  phones: {
    number_masked: string | null
    is_primary: boolean
    is_mobile_money: boolean
    provider: string | null
    is_default_payment: boolean
  }[]
  /** Changes of login number, newest first (masked); absent on an older API. */
  login_number_changes?: LoginNumberChange[]
  counters: { groups_count: number, organized_tontines: number, active_sessions: number }
  /** As they apply (defaults filled); null for a deleted account. */
  notification_settings?: NotificationSettings | null
}

/** Quiet hours in the phone's zone and the families the user muted. */
export interface NotificationSettings {
  quiet_hours: boolean
  quiet_hours_start: string
  quiet_hours_end: string
  time_zone: string
  muted_families: string[]
}

/** PENDING waits its 48 hours (or was just asked), APPLIED took effect. */
export interface LoginNumberChange {
  from_masked: string
  to_masked: string
  requested_at: string
  effective_at: string
  status: 'PENDING' | 'APPLIED' | 'CANCELLED'
}

export interface UserGroupMembership {
  group_id: string
  group_name: string
  group_type: 'SPLIT_BILL' | 'TONTINE'
  role: 'ADMIN' | 'MEMBER'
  tontine_role: 'PRESIDENT' | 'TREASURER' | 'MEMBER' | null
  tontine_member_status: 'ACTIVE' | 'BANNED' | 'LEFT' | null
  joined_at: string
  is_archived: boolean
}

export interface UserSession {
  id: string
  device_name: string | null
  kind: 'USER' | 'ADMIN'
  created_at: string
  last_used_at: string
  expires_at: string | null
}

const USERS_KEY = ['admin', 'users'] as const

export function useUsersQuery(params: MaybeRefOrGetter<UsersQuery>) {
  return useQuery({
    queryKey: computed(() => [...USERS_KEY, 'list', toValue(params)]),
    queryFn: async (): Promise<UsersPage> => {
      const { data, meta } = await http.get<AdminUserListItem[]>('/admin/users', toValue(params))
      return { items: data, pagination: meta?.pagination }
    },
    placeholderData: keepPreviousData,
  })
}

export function useUserQuery(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => [...USERS_KEY, 'detail', toValue(id)]),
    queryFn: async () => (await http.get<AdminUserDetail>(`/admin/users/${toValue(id)}`)).data,
  })
}

export function useUserGroupsQuery(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => [...USERS_KEY, 'groups', toValue(id)]),
    queryFn: async () => (await http.get<{ items: UserGroupMembership[] }>(`/admin/users/${toValue(id)}/groups`)).data.items,
  })
}

export function useUserSessionsQuery(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => [...USERS_KEY, 'sessions', toValue(id)]),
    queryFn: async () => (await http.get<{ items: UserSession[] }>(`/admin/users/${toValue(id)}/sessions`)).data.items,
    // Sessions end at any moment (logout, expiry): never serve them from cache.
    staleTime: 0,
  })
}

export function useRevokeSession(userId: MaybeRefOrGetter<string>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ sessionId, reason }: { sessionId: string, reason?: string }) => {
      const headers = reason ? { [ADMIN_REASON_HEADER]: toHeaderValue(reason) } : undefined
      await http.request<void>(`/admin/users/${toValue(userId)}/sessions/${sessionId}`, { method: 'DELETE', headers })
    },
    // Also on error: a 404 means the session is already gone, the list must catch up.
    onSettled: () => client.invalidateQueries({ queryKey: [...USERS_KEY, 'sessions', toValue(userId)] }),
  })
}

/** Signs every device of the user out, except the calling admin's own session. Answers how many. */
export function useRevokeAllSessions(userId: MaybeRefOrGetter<string>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ reason }: { reason: string }) =>
      (await http.request<{ revoked: number }>(`/admin/users/${toValue(userId)}/sessions`, { method: 'DELETE', headers: reasonHeaders(reason) })).data,
    onSettled: () => client.invalidateQueries({ queryKey: [...USERS_KEY, 'sessions', toValue(userId)] }),
  })
}

/** Returns the full primary phone. The reason is mandatory and stored in the audit log. */
export function useRevealPhone(userId: MaybeRefOrGetter<string>) {
  return useMutation({
    mutationFn: async ({ reason }: { reason: string }) =>
      (await http.post<{ phone: string }>(`/admin/users/${toValue(userId)}/reveal-phone`, undefined, {
        [ADMIN_REASON_HEADER]: toHeaderValue(reason),
      })).data.phone,
  })
}

function reasonHeaders(reason: string) {
  return { [ADMIN_REASON_HEADER]: toHeaderValue(reason) }
}

/** Blocks sign-in and closes every session of the account. Nothing else changes (groups, ledger). */
export function useSuspendUser(userId: MaybeRefOrGetter<string>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ reason }: { reason: string }) =>
      (await http.post<{ id: string, suspended_at: string }>(`/admin/users/${toValue(userId)}/suspend`, undefined, reasonHeaders(reason))).data,
    onSuccess: () => client.invalidateQueries({ queryKey: USERS_KEY }),
  })
}

export function useUnsuspendUser(userId: MaybeRefOrGetter<string>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ reason }: { reason: string }) =>
      (await http.post<{ id: string, suspended_at: null }>(`/admin/users/${toValue(userId)}/unsuspend`, undefined, reasonHeaders(reason))).data,
    onSuccess: () => client.invalidateQueries({ queryKey: USERS_KEY }),
  })
}

/**
 * Undoes the last change of login number (an account taken over): the old number signs in
 * again, the new one leaves the account and every device is signed out. Audited by the API.
 */
export function useRestoreLoginNumber(userId: MaybeRefOrGetter<string>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ reason }: { reason: string }) =>
      (await http.post<{ restored: string, revoked: number }>(`/admin/users/${toValue(userId)}/restore-login-number`, undefined, reasonHeaders(reason))).data,
    onSuccess: () => client.invalidateQueries({ queryKey: USERS_KEY }),
  })
}

/** Something that keeps an account from being deleted (409 of DELETE /admin/users/:id, in `details.blockers`). */
export interface DeletionBlocker {
  type: 'SPLIT_BALANCE' | 'TONTINE_CYCLE' | 'TONTINE_TREASURER' | 'TONTINE_MONEY_IN_HAND' | 'TONTINE_DEBT' | 'TONTINE_FINE' | 'PAYMENT_TO_CONFIRM'
  group_id?: string
  group_name?: string
  amount?: number
  currency?: string
}

/** Deletes the account on the person's request, as the app does: anonymised, numbers in quarantine. */
export function useDeleteUser(userId: MaybeRefOrGetter<string>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ reason }: { reason: string }) => {
      await http.request<void>(`/admin/users/${toValue(userId)}`, { method: 'DELETE', headers: reasonHeaders(reason) })
    },
    onSuccess: () => client.invalidateQueries({ queryKey: USERS_KEY }),
  })
}

/** Lets a new account take a released number now instead of after its 180-day quarantine. */
export function useReleaseQuarantine() {
  return useMutation({
    mutationFn: async ({ phoneNumber, reason }: { phoneNumber: string, reason: string }) => {
      await http.post<void>('/admin/phones/release-quarantine', { phone_number: phoneNumber }, reasonHeaders(reason))
    },
  })
}
