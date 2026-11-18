/** Decimal places of each currency's smallest unit (XAF and XOF have none). */
const MINOR_DIGITS: Record<string, number> = { XAF: 0, XOF: 0, GHS: 2, NGN: 2 }

/** The API stores money as integers in the smallest unit; this renders it for people. */
export function formatAmount(amount: number, currency = 'XAF'): string {
  const digits = MINOR_DIGITS[currency] ?? 2
  const value = amount / 10 ** digits
  const text = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
  return `${text} ${currency}`
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(iso))
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}
