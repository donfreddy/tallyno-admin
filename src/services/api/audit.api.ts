import type { MaybeRefOrGetter } from 'vue'

import { keepPreviousData, useQuery } from '@tanstack/vue-query'

import type { PaginationMeta } from '../types/response.type'

import { http } from '../http'

/** Item of GET /admin/audit-logs. ip and user agent are never sent. */
export interface AuditLogEntry {
  id: string
  created_at: string
  admin_user_id: string
  /** The admin's current display name (null name for a deleted account). */
  admin?: { id: string, name: string | null } | null
  action: string
  target_type: string
  target_id: string | null
  reason: string | null
  metadata: Record<string, unknown> | null
}

export interface AuditQuery {
  target_type?: string
  target_id?: string
  admin_user_id?: string
  action?: string
  /** Bare dates (YYYY-MM-DD); the API reads `to` as the end of that day, UTC. */
  from?: string
  to?: string
  page: number
  page_size: number
}

export interface AuditPage {
  items: AuditLogEntry[]
  pagination: PaginationMeta | undefined
}

export function useAuditLogsQuery(params: MaybeRefOrGetter<AuditQuery | null>) {
  return useQuery({
    queryKey: computed(() => ['admin', 'audit-logs', toValue(params)]),
    queryFn: async (): Promise<AuditPage> => {
      const { data, meta } = await http.get<AuditLogEntry[]>('/admin/audit-logs', toValue(params) ?? undefined)
      return { items: data, pagination: meta?.pagination }
    },
    enabled: () => toValue(params) !== null,
    placeholderData: keepPreviousData,
    staleTime: 0,
  })
}

/** An admin who appears in the audit log, for the filter. */
export interface AuditAdmin {
  id: string
  /** null for a deleted or unnamed account. */
  name: string | null
  last_action_at: string
}

export function useAuditAdminsQuery() {
  return useQuery({
    queryKey: ['admin', 'audit-logs', 'admins'],
    queryFn: async (): Promise<AuditAdmin[]> => {
      const { data } = await http.get<{ items: AuditAdmin[] }>('/admin/audit-logs/admins')
      return data.items
    },
    staleTime: 5 * 60_000,
  })
}
