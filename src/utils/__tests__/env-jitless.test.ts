import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { z } from '@/lib/zod'
import { EnvSchema } from '@/validators/env.validator'

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) {
      return name === '__tests__' ? [] : sources(path)
    }
    return /\.(?:ts|vue)$/.test(name) ? [path] : []
  })
}

describe('zod under the content security policy', () => {
  it('has compiled validators off, so no schema calls new Function', () => {
    expect(z.config().jitless).toBe(true)
    expect(EnvSchema.safeParse({ VITE_SERVER_API_URL: 'https://api.example.com', VITE_SERVER_API_PREFIX: '/v1' }).success).toBe(true)
  })

  it('every schema imports z from @/lib/zod, never from zod itself', () => {
    const root = resolve(process.cwd(), 'src')
    const direct = sources(root)
      .filter(path => !path.endsWith(join('lib', 'zod.ts')))
      .filter(path => /from ['"]zod(?:\/[^'"]*)?['"]/.test(readFileSync(path, 'utf8')))
    expect(direct).toEqual([])
  })
})
