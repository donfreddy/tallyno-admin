import type { Router } from 'vue-router'

import { setupAuthGuard } from './auth-guard'
import { setupCommonGuard } from './common-guard'
import { setupPermissionGuard } from './permission-guard'

export function setupRouterGuard(router: Router) {
  setupCommonGuard(router)
  setupAuthGuard(router)
  setupPermissionGuard(router)
}
