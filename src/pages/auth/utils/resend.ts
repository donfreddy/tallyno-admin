import type { PhoneCodeChannel } from '@/services/api/auth.api'

/**
 * Seconds before a code can be asked again. A relayed code needs the team a few minutes,
 * and the API allows 3 codes per number per hour; a Firebase SMS comes at once.
 */
export function resendDelay(channel: PhoneCodeChannel): number {
  return channel === 'relay' ? 300 : 30
}

/** "Renvoyer le code (5 min)", then in seconds for the last minute. */
export function resendLabel(seconds: number): string {
  if (seconds <= 0) {
    return 'Renvoyer le code'
  }
  const left = seconds >= 60 ? `${Math.ceil(seconds / 60)} min` : `${seconds} s`
  return `Renvoyer le code (${left})`
}
