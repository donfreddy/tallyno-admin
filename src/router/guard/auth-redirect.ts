import type { RouteLocationRaw } from 'vue-router'

export const SIGN_IN_PATH = '/auth/sign-in'
export const HOME_PATH = '/dashboard'

/** Accepts only same-origin absolute paths, so ?redirect= cannot send an admin elsewhere. */
export function safeRedirect(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.startsWith(SIGN_IN_PATH)) {
    return HOME_PATH
  }
  return value
}

interface GuardInput {
  isLogin: boolean
  isPublic: boolean
  toPath: string
  toFullPath: string
  redirectQuery: unknown
}

/**
 * Deny by default: every route needs a session unless it is flagged `meta.public`.
 * Returns undefined to let the navigation through.
 */
export function resolveAuthRedirect(input: GuardInput): RouteLocationRaw | undefined {
  if (input.isPublic) {
    if (input.isLogin && input.toPath === SIGN_IN_PATH) {
      return { path: safeRedirect(input.redirectQuery) }
    }
    return undefined
  }
  if (!input.isLogin) {
    const query = input.toFullPath === '/' ? {} : { redirect: input.toFullPath }
    return { path: SIGN_IN_PATH, query }
  }
  return undefined
}
