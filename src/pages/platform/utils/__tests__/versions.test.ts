import { describe, expect, it } from 'vitest'

import type { InstalledVersionRow } from '@/services/api/platform.api'

import { blockedAccounts, compareVersions, defaultCandidate, impactSentence, parseVersion } from '../versions'

const ROWS: InstalledVersionRow[] = [
  { platform: 'ANDROID', version: '1.10.0', accounts: 5 },
  { platform: 'ANDROID', version: '1.9.0', accounts: 7 },
  { platform: 'ANDROID', version: '1.8.0', accounts: 4 },
  { platform: 'IOS', version: '1.8.0', accounts: 2 },
  { platform: null, version: null, accounts: 3 },
]

describe('parseVersion and compareVersions', () => {
  it('reads x.y.z only', () => {
    expect(parseVersion(' 1.9.0 ')).toEqual([1, 9, 0])
    for (const bad of ['1.9', 'v1.9.0', '1.9.0+16', '1.9.0-beta', '', 'abc']) {
      expect(parseVersion(bad)).toBeNull()
    }
  })

  it('compares numerically', () => {
    expect(compareVersions([1, 10, 0], [1, 9, 0])).toBeGreaterThan(0)
    expect(compareVersions([1, 9, 0], [1, 9, 0])).toBe(0)
  })
})

describe('blockedAccounts', () => {
  it('counts the accounts of the platform strictly below the candidate, and the unknown build apart', () => {
    expect(blockedAccounts(ROWS, 'ANDROID', '1.9.0')).toEqual({ known: 4, unknown: 3 })
    expect(blockedAccounts(ROWS, 'ANDROID', '1.10.0')).toEqual({ known: 11, unknown: 3 })
    expect(blockedAccounts(ROWS, 'ANDROID', '1.8.0')).toEqual({ known: 0, unknown: 3 })
  })

  it('leaves the other platform alone', () => {
    expect(blockedAccounts(ROWS, 'IOS', '1.9.0')).toEqual({ known: 2, unknown: 3 })
  })

  it('refuses a malformed candidate', () => {
    expect(blockedAccounts(ROWS, 'ANDROID', '1.9')).toBeNull()
  })
})

describe('impactSentence', () => {
  it('says how many would be blocked, the unknown build as an upper bound', () => {
    expect(impactSentence('ANDROID', '1.10.0', { known: 14, unknown: 3 })).toBe(
      '14 comptes actifs seraient bloqués en passant la version minimale Android à 1.10.0, plus jusqu\'à 3 sur une version trop ancienne pour l\'indiquer.',
    )
  })

  it('agrees with one account and with none', () => {
    expect(impactSentence('IOS', '1.9.0', { known: 1, unknown: 0 })).toBe(
      '1 compte actif serait bloqué en passant la version minimale iOS à 1.9.0.',
    )
    expect(impactSentence('ANDROID', '1.8.0', { known: 0, unknown: 0 })).toBe(
      'Aucun compte actif ne serait bloqué en passant la version minimale Android à 1.8.0.',
    )
  })
})

describe('defaultCandidate', () => {
  it('takes the latest version when set, else the newest seen', () => {
    expect(defaultCandidate(ROWS, 'ANDROID', '1.11.0')).toBe('1.11.0')
    expect(defaultCandidate(ROWS, 'ANDROID', null)).toBe('1.10.0')
    expect(defaultCandidate(ROWS, 'IOS', null)).toBe('1.8.0')
    expect(defaultCandidate([], 'IOS', null)).toBe('')
  })
})
