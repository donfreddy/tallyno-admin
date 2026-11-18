import type { Router } from 'vue-router'

import pinia from '@/plugins/pinia/setup'
import { useAuthStore } from '@/stores/auth'

import { resolveAuthRedirect } from './auth-redirect'

export function setupAuthGuard(router: Router) {
  router.beforeEach((to) => {
    const authStore = useAuthStore(pinia)
    return resolveAuthRedirect({
      isLogin: authStore.isLogin,
      isPublic: to.meta.public === true,
      toPath: to.path,
      toFullPath: to.fullPath,
      redirectQuery: to.query.redirect,
    })
  })
}
