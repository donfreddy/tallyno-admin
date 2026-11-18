import type { WritableComputedRef } from 'vue'

/**
 * A string state kept in the URL query (shareable between admins, survives a reload).
 * Values outside `allowed` fall back to the default, so a hand-edited URL cannot break a page.
 * The default value is not written to the URL.
 */
export function useUrlState<T extends string = string>(
  key: string,
  // NoInfer: the type comes from `allowed` or an explicit argument, not from the literal default.
  fallback: NoInfer<T>,
  allowed?: readonly T[],
): WritableComputedRef<T> {
  const route = useRoute()
  const router = useRouter()

  return computed<T>({
    get: () => {
      const raw = route.query[key]
      const value = Array.isArray(raw) ? raw[0] : raw
      if (typeof value === 'string' && value !== '' && (!allowed || allowed.includes(value as T))) {
        return value as T
      }
      return fallback
    },
    set: (value) => {
      void router.replace({ query: { ...route.query, [key]: value === fallback ? undefined : value } })
    },
  })
}
