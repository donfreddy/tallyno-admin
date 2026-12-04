import { describe, expect, it } from 'vitest'

import { resendDelay, resendLabel } from '../resend'

describe('resendDelay', () => {
  it('waits 5 minutes for a relayed code, 30 seconds for an SMS', () => {
    expect(resendDelay('relay')).toBe(300)
    expect(resendDelay('sms')).toBe(30)
  })
})

describe('resendLabel', () => {
  it('counts in minutes, rounded up, while a minute or more is left', () => {
    expect(resendLabel(300)).toBe('Renvoyer le code (5 min)')
    expect(resendLabel(241)).toBe('Renvoyer le code (5 min)')
    expect(resendLabel(60)).toBe('Renvoyer le code (1 min)')
  })

  it('counts in seconds for the last minute, then offers the resend', () => {
    expect(resendLabel(30)).toBe('Renvoyer le code (30 s)')
    expect(resendLabel(0)).toBe('Renvoyer le code')
  })
})
