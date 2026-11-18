import { describe, expect, it } from 'vitest'

import { firebaseErrorMessage } from '../firebase'

describe('firebaseErrorMessage', () => {
  it('translates known Firebase codes to French', () => {
    expect(firebaseErrorMessage({ code: 'auth/invalid-verification-code' })).toBe('Code incorrect.')
    expect(firebaseErrorMessage({ code: 'auth/too-many-requests' })).toContain('Trop de tentatives')
  })

  it('falls back to the error message for unknown codes', () => {
    expect(firebaseErrorMessage(Object.assign(new Error('boom'), { code: 'auth/unknown' }))).toBe('boom')
  })

  it('never throws on odd inputs', () => {
    expect(firebaseErrorMessage(undefined)).toBe('Erreur de connexion inconnue.')
    expect(firebaseErrorMessage('x')).toBe('Erreur de connexion inconnue.')
  })
})
