const E164 = /^\+[1-9]\d{7,14}$/

/**
 * Normalises a typed phone number to E.164, or returns null when it cannot.
 * Accepts spaces, dots, dashes and parentheses, and the "00" international prefix.
 * A country code is required: guessing one would sign an admin in with the wrong number.
 */
export function toE164(input: string): string | null {
  const cleaned = input.trim().replace(/[\s().-]/g, '')
  const withPlus = cleaned.startsWith('00') ? `+${cleaned.slice(2)}` : cleaned
  return E164.test(withPlus) ? withPlus : null
}

/** "+237671842701" becomes "+237 6•• •• •• 01" style masking for display. */
export function maskPhone(e164: string): string {
  if (e164.length < 7) {
    return e164
  }
  return `${e164.slice(0, 4)} ${'•'.repeat(Math.max(e164.length - 6, 2))} ${e164.slice(-2)}`
}
