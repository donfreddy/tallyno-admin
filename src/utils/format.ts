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
