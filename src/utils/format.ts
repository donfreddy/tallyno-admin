/**
 * The API stores money as integers in whole units of the currency, for every
 * currency (francs, cedis, nairas; never cents): printed as stored.
 */
export function formatAmount(amount: number, currency = 'XAF'): string {
  const text = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(amount)
  return `${text} ${currency}`
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(iso))
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

/**
 * A count with its noun agreed, French style: 0 and 1 take the singular.
 * `count(4, 'ligne')` is "4 lignes"; pass [many] when it is not one + "s".
 */
export function count(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('fr-FR')} ${Math.abs(n) >= 2 ? many : one}`
}
