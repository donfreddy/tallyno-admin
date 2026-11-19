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
