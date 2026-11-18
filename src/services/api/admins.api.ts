import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import type { AdminRole } from '@/constants/permissions'

import { ADMIN_REASON_HEADER, toHeaderValue } from '@/utils/admin-reason'

import { http } from '../http'

export interface AdminEntry {
  user_id: string | null
  name: string | null
  phone_masked: string
  role: AdminRole
  /** 'env' admins come from the API configuration: they cannot be changed here. */
  source: 'env' | 'db'
  granted_at: string | null
  suspended: boolean
}

const ADMINS_KEY = ['admin', 'admins'] as const

export function useAdminsQuery() {
  return useQuery({
    queryKey: ADMINS_KEY,
    queryFn: async () => (await http.get<{ items: AdminEntry[] }>('/admin/admins')).data.items,
    staleTime: 0,
  })
}

export function useSetAdminRole() {
  const client = useQueryClient()
  return useMutation({
    // A role change is the most sensitive action of the admin: the API requires a reason and audits it.
    mutationFn: async ({ userId, role, reason }: { userId: string, role: AdminRole, reason: string }) =>
      (await http.request<{ user_id: string, role: AdminRole }>(`/admin/admins/${userId}/role`, {
        method: 'PUT',
        body: { role },
        headers: { [ADMIN_REASON_HEADER]: toHeaderValue(reason) },
      })).data,
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin'] }),
  })
}

export function useRevokeAdminRole() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async ({ userId, reason }: { userId: string, reason: string }) => {
      await http.request<void>(`/admin/admins/${userId}`, { method: 'DELETE', headers: { [ADMIN_REASON_HEADER]: toHeaderValue(reason) } })
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin'] }),
  })
}
