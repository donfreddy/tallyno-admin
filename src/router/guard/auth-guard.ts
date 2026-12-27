import type { Router } from 'vue-router'

import pinia from '@/plugins/pinia/setup'
import { tabSession } from '@/services/session'
import { useAuthStore } from '@/stores/auth'

import { resolveAuthRedirect } from './auth-redirect'

export function setupAuthGuard(router: Router) {
  // Listen from the start, so this tab can lend its session to the next one.
  tabSession()
  router.beforeEach(async (to) => {
    const authStore = useAuthStore(pinia)
    // A new tab (Cmd+click, link pasted) borrows the session of an open tab; its identity loads next.
    if (!authStore.isLogin && to.meta.public !== true) {
      const lent = await tabSession().ask()
      if (lent && !authStore.isLogin) {
        authStore.setSession(lent.token, lent.phone)
      }
    }
    return resolveAuthRedirect({
      isLogin: authStore.isLogin,
      isPublic: to.meta.public === true,
      toPath: to.path,
      toFullPath: to.fullPath,
      redirectQuery: to.query.redirect,
    })
  })
}
