export const NAME_MIN = 2
export const NAME_MAX = 100

/** Trims and collapses inner spaces: what is sent to the API and shown everywhere. */
export function normaliseName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

/**
 * Returns the problems with a display name, in reading order. The API only needs 1 to 100
 * characters; the admin asks a little more because this name labels who did what in the audit
 * journal, and it is also the name shown in the mobile app (same account).
 */
export function validateName(raw: string): string[] {
  const name = normaliseName(raw)
  const errors: string[] = []
  if (name.length < NAME_MIN) {
    errors.push(`Au moins ${NAME_MIN} caractères.`)
  }
  if (name.length > NAME_MAX) {
    errors.push(`${NAME_MAX} caractères au maximum.`)
  }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001F\u007F]/.test(name)) {
    errors.push('Caractères de contrôle interdits.')
  }
  if (/\d(?:[\s().-]?\d){6,}/.test(name)) {
    errors.push('Évitez un numéro de téléphone dans le nom : il serait masqué dans l\'administration.')
  }
  return errors
}
