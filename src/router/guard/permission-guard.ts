import type { RouteLocationRaw, Router } from 'vue-router'

import pinia from '@/plugins/pinia/setup'
import { assertAdmin } from '@/services/api/auth.api'
import { useAuthStore } from '@/stores/auth'

export const FORBIDDEN_PATH = '/errors/403'

interface PermissionInput {
  isPublic: boolean
  requires: string | undefined
  permissions: readonly string[]
}

/**
 * A page that declares `meta.requires` is only reachable with that permission. The menu hides
 * what an admin cannot open, this is the real check for a typed or bookmarked URL (the API
 * enforces the same rules: this is for a clear page instead of a wall of 403 errors).
 */
export function resolvePermissionRedirect(input: PermissionInput): RouteLocationRaw | undefined {
  if (input.isPublic || !input.requires) {
    return undefined
  }
  return input.permissions.includes(input.requires) ? undefined : { path: FORBIDDEN_PATH }
}

export function setupPermissionGuard(router: Router) {
  router.beforeEach(async (to) => {
    const auth = useAuthStore(pinia)
    if (to.meta.public === true || !auth.isLogin) {
      return undefined
    }
    // A session saved before roles existed has no identity yet: load it once.
    if (!auth.hasIdentity) {
      try {
        auth.setIdentity(await assertAdmin())
      }
      catch {
        // A 401 already ends the session (http.ts); anything else surfaces on the page itself.
        return undefined
      }
    }
    return resolvePermissionRedirect({
      isPublic: false,
      requires: to.meta.requires,
      permissions: auth.permissions,
    })
  })
}
