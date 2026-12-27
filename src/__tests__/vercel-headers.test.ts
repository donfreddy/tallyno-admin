import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

interface VercelConfig {
  headers: { source: string, headers: { key: string, value: string }[] }[]
}

const config = JSON.parse(readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8')) as VercelConfig
const headers = config.headers.find(h => h.source === '/(.*)')?.headers ?? []
const csp = headers.find(h => h.key.startsWith('Content-Security-Policy'))

/** The CSP as a map of directive to its sources. */
function directives(value: string): Map<string, string[]> {
  return new Map(value.split(';').map(d => d.trim()).filter(Boolean).map((d) => {
    const [name, ...sources] = d.split(/\s+/)
    return [name, sources]
  }))
}

describe('content security policy of the deployed admin', () => {
  const policy = directives(csp?.value ?? '')

  it('is enforced, not only reported', () => {
    expect(csp?.key).toBe('Content-Security-Policy')
  })

  it('lets the admin call the production API and the staging one', () => {
    expect(policy.get('connect-src')).toEqual(expect.arrayContaining(['\'self\'', 'https://api.tallyno.com', 'https://tallyno.meragix.dev']))
  })

  it('lets the sign-in reach Firebase Auth and reCAPTCHA', () => {
    expect(policy.get('connect-src')).toEqual(expect.arrayContaining(['https://*.googleapis.com', 'https://www.google.com']))
    expect(policy.get('script-src')).toEqual(expect.arrayContaining(['\'self\'', 'https://www.google.com', 'https://www.gstatic.com']))
    expect(policy.get('frame-src')).toEqual(expect.arrayContaining(['https://www.google.com', 'https://*.firebaseapp.com']))
  })

  it('runs no inline or evaluated script, and cannot be framed', () => {
    const script = policy.get('script-src') ?? []
    expect(script).not.toContain('\'unsafe-inline\'')
    expect(script).not.toContain('\'unsafe-eval\'')
    expect(policy.get('default-src')).toEqual(['\'self\''])
    expect(policy.get('object-src')).toEqual(['\'none\''])
    expect(policy.get('frame-ancestors')).toEqual(['\'none\''])
    expect(policy.get('base-uri')).toEqual(['\'self\''])
  })
})
