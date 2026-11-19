import { describe, expect, it } from 'vitest'

import { normaliseName, validateName } from '../name'

describe('normaliseName', () => {
  it('trims and collapses inner whitespace', () => {
    expect(normaliseName('  Freddy   Tamwo \n')).toBe('Freddy Tamwo')
  })
})

describe('validateName', () => {
  it('accepts a normal name, accents and hyphens included', () => {
    expect(validateName('Freddy Tamwo')).toEqual([])
    expect(validateName('Marie-Claire N’Diaye')).toEqual([])
  })

  it('refuses an empty, whitespace-only or one-letter name', () => {
    expect(validateName('')).toHaveLength(1)
    expect(validateName('    ')).toHaveLength(1)
    expect(validateName('A')).toHaveLength(1)
  })

  it('refuses a name above 100 characters, counted after trimming', () => {
    expect(validateName('a'.repeat(100))).toEqual([])
    expect(validateName('a'.repeat(101))).toHaveLength(1)
    expect(validateName(`  ${'a'.repeat(100)}  `)).toEqual([])
  })

  it('refuses control characters', () => {
    expect(validateName('Fred\u0007dy')).toContain('Caractères de contrôle interdits.')
  })

  it('warns about a phone number in the name, with or without separators', () => {
    expect(validateName('Awa 677123456')).toHaveLength(1)
    expect(validateName('Awa 677-12-34-56')).toHaveLength(1)
    expect(validateName('Tontine 2026')).toEqual([])
  })
})
