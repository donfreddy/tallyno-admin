export const MESSAGE_PERIODS = ['7', '30', '90'] as const
export type MessagePeriod = (typeof MESSAGE_PERIODS)[number]

/**
 * First day of the last `days` days, today included, as the API reads a date (YYYY-MM-DD, a UTC
 * day, both ends included).
 */
export function periodStart(days: number, now: Date = new Date()): string {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1)))
  return start.toISOString().slice(0, 10)
}
