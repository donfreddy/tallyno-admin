import { describe, expect, it } from 'vitest'

import { HOME_PATH, resolveAuthRedirect, safeRedirect, SIGN_IN_PATH } from '../auth-redirect'

const base = { isLogin: false, isPublic: false, toPath: '/payments', toFullPath: '/payments?page=2', redirectQuery: undefined }

describe('resolveAuthRedirect', () => {
  it('sends an anonymous visitor to sign-in and remembers where they were going', () => {
    expect(resolveAuthRedirect(base)).toEqual({ path: SIGN_IN_PATH, query: { redirect: '/payments?page=2' } })
  })

  it('does not add a redirect for the root path', () => {
    expect(resolveAuthRedirect({ ...base, toPath: '/', toFullPath: '/' })).toEqual({ path: SIGN_IN_PATH, query: {} })
  })

  it('lets a signed-in admin through', () => {
    expect(resolveAuthRedirect({ ...base, isLogin: true })).toBeUndefined()
  })

  it('lets anyone reach a public route', () => {
    expect(resolveAuthRedirect({ ...base, isPublic: true, toPath: SIGN_IN_PATH, toFullPath: SIGN_IN_PATH })).toBeUndefined()
  })

  it('bounces a signed-in admin away from sign-in to the requested page', () => {
    const result = resolveAuthRedirect({ ...base, isLogin: true, isPublic: true, toPath: SIGN_IN_PATH, toFullPath: SIGN_IN_PATH, redirectQuery: '/vouchers' })
    expect(result).toEqual({ path: '/vouchers' })
  })

  it('denies by default: a route without meta.public needs a session', () => {
    expect(resolveAuthRedirect({ ...base, isPublic: false })).toBeDefined()
  })
})

describe('safeRedirect', () => {
  it.each([
    [undefined, HOME_PATH],
    ['', HOME_PATH],
    ['//evil.example', HOME_PATH],
    ['https://evil.example', HOME_PATH],
    ['javascript:alert(1)', HOME_PATH],
    ['/auth/sign-in', HOME_PATH],
    [['/a'], HOME_PATH],
    ['/vouchers', '/vouchers'],
    ['/payments?page=2', '/payments?page=2'],
  ])('%j gives %s', (input, expected) => {
    expect(safeRedirect(input)).toBe(expected)
  })
})
