export const ADMIN_REASON_HEADER = 'X-Admin-Reason'
export const ADMIN_REASON_MIN_LENGTH = 5
const MAX_LENGTH = 500

/**
 * HTTP header values must fit in Latin-1: fetch throws on anything above U+00FF
 * (typographic apostrophes, oe ligature, emoji). Accents like e-acute are fine.
 * Replaces what can be replaced and turns the rest into "?", so a reason typed
 * by a French speaker never makes the request fail.
 */
export function toHeaderValue(reason: string): string {
  const latin1 = reason
    .normalize('NFC')
    .replace(/[\u2018\u2019]/g, '\'')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u0153/g, 'oe')
    .replace(/\u0152/g, 'OE')
    .replace(/[\u2013\u2014]/g, '-')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()

  // One "?" per code point above U+00FF (an emoji counts once).
  return Array.from(latin1, char => (char.charCodeAt(0) > 0xFF ? '?' : char)).join('').slice(0, MAX_LENGTH)
}

export function isValidReason(reason: string): boolean {
  return toHeaderValue(reason).length >= ADMIN_REASON_MIN_LENGTH
}
