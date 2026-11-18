import { describe, expect, it } from 'vitest'
import { routes } from 'vue-router/auto-routes'

interface FlatRoute {
  path: string
  meta: Record<string, unknown>
}

/** Leaf routes with the meta vue-router would merge from their parents. */
function leaves(list: readonly any[], parentPath = '', parentMeta: Record<string, unknown> = {}): FlatRoute[] {
  return list.flatMap((route) => {
    const path = `${parentPath}/${String(route.path).replace(/^\//, '')}`.replace(/\/+$/, '') || '/'
    const meta = { ...parentMeta, ...route.meta }
    return route.children?.length ? leaves(route.children, path, meta) : [{ path, meta }]
  })
}

describe('route table', () => {
  const flat = leaves(routes as readonly any[])

  it('exposes exactly the sign-in and error pages without a session', () => {
    const publicPaths = flat.filter(r => r.meta.public === true).map(r => r.path).sort()

    expect(publicPaths).toEqual([
      '/auth',
      '/auth/sign-in',
      '/errors',
      '/errors/401',
      '/errors/403',
      '/errors/404',
      '/errors/500',
      '/errors/503',
    ])
  })

  it('keeps the dashboard, finance pages and the catch-all private', () => {
    const privatePaths = flat.filter(r => r.meta.public !== true).map(r => r.path)

    expect(privatePaths).toEqual(expect.arrayContaining(['/dashboard', '/payments', '/vouchers']))
    expect(flat.find(r => r.path === '/')?.meta.public).not.toBe(true)
    expect(flat.filter(r => r.path.includes(':')).every(r => r.meta.public !== true)).toBe(true)
  })
})
