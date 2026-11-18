import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import type { AdminRole } from '@/constants/permissions'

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
    mutationFn: async ({ userId, role }: { userId: string, role: AdminRole }) =>
      (await http.request<{ user_id: string, role: AdminRole }>(`/admin/admins/${userId}/role`, { method: 'PUT', body: { role } })).data,
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin'] }),
  })
}

export function useRevokeAdminRole() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (userId: string) => {
      await http.delete<void>(`/admin/admins/${userId}`)
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['admin'] }),
  })
}
