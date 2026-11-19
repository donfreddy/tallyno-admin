import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'

import { http } from '../http'

/** GET /me: the same endpoint as the mobile app (the admin session is a session of the same account). */
export interface MyProfile {
  id: string
  primary_phone: string
  name: string | null
  created_at: string
  /** Short code the person can read out to support. */
  support_code?: string
}

const ME_KEY = ['me'] as const

export function useMyProfileQuery() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: async () => (await http.get<MyProfile>('/me')).data,
    staleTime: 5 * 60_000,
  })
}

/** PATCH /me. The name is the account's name: it also changes in the mobile app. */
export function useUpdateMyName() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (name: string) => (await http.patch<{ id: string, name: string | null }>('/me', { name })).data,
    onSuccess: () => client.invalidateQueries({ queryKey: ME_KEY }),
  })
}
