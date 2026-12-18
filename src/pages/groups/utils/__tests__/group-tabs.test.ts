import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// A tab trigger missing from the URL allow-list falls back to the overview:
// the tab looks present but can never open.
describe('group page tabs', () => {
  it('every tab trigger is allowed in the URL', () => {
    const page = readFileSync(resolve(__dirname, '../../[id]/index.vue'), 'utf8')
    const allowed = /const TABS = \[([^\]]*)\]/.exec(page)?.[1] ?? ''
    const triggers = [...page.matchAll(/<UiTabsTrigger[^>]*value="([^"]+)"/g)].map(m => m[1])
    expect(triggers.length).toBeGreaterThan(0)
    for (const value of triggers)
      expect(allowed).toContain(`'${value}'`)
  })
})
