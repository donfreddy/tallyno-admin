import type { BureauDashboard, BureauMember, BureauRound, BureauSummary } from '@/services/api/groups.api'

import { formatAmount } from '@/utils/format'

/** "2 en retard • 1 non payé": why a member is on the call list. */
export function problemsLine(m: BureauMember): string {
  const parts: string[] = []
  if (m.late > 0)
    parts.push(`${m.late} en retard`)
  if (m.missed > 0)
    parts.push(m.missed === 1 ? '1 non payé' : `${m.missed} non payés`)
  return parts.join(' • ')
}

/** "7 sur 9 à l'heure • 1 en retard • 1 non payé", worded as in the app. */
export function punctualityLine(m: BureauMember): string {
  return [`${m.on_time} sur ${m.due} à l'heure`, problemsLine(m)].filter(Boolean).join(' • ')
}

/**
 * "8 • dont 5 suivis d'un paiement sous 48 h": the API counts reminders a
 * payment followed, not payments (three reminders before one payment are
 * three), worded as in the app.
 */
export function remindersLine(sent: number, followed: number): string {
  if (followed === 0)
    return `${sent} • aucun n'a été suivi d'un paiement sous 48 h`
  return `${sent} • dont ${followed} ${followed > 1 ? 'suivis' : 'suivi'} d'un paiement sous 48 h`
}

/** A round's day as the group lives it, in Douala, whatever the browser's zone. */
export function roundDay(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Africa/Douala' }).format(new Date(iso))
}

/** Share of the pot collected, rounded down so 99.6 % never reads 100 %. */
export function collectedPercent(r: BureauRound): number {
  if (r.expected <= 0)
    return 0
  return Math.min(100, Math.floor((r.collected * 100) / r.expected))
}

/** "6 h", "1,5 j", "moins d'une heure", worded as in the app. */
export function confirmationDelay(hours: number): string {
  if (hours < 1)
    return 'moins d\'une heure'
  if (hours < 24)
    return `${Math.round(hours)} h`
  return `${(hours / 24).toFixed(1).replace('.', ',')} j`
}

/** Whole percent of the meetings paid on time, as the app rounds it; null when none is counted yet. */
export function onTimePercent(s: BureauSummary): number | null {
  return s.due > 0 ? Math.min(100, Math.round((s.on_time * 100) / s.due)) : null
}

/** "85 % collecté • 14 paiements sur 18 à l'heure", the cycle in one line. */
export function summaryLine(s: BureauSummary): string {
  const collected = s.expected > 0 ? Math.min(100, Math.floor((s.collected * 100) / s.expected)) : 0
  const parts = [`${collected} % collecté`]
  if (s.due > 0)
    parts.push(`${s.on_time} paiement${s.on_time > 1 ? 's' : ''} sur ${s.due} à l'heure`)
  return parts.join(' • ')
}

/** "Ponctualité : 11 points de mieux qu'au cycle 1", or null without a cycle to compare. */
export function comparedLine(board: BureauDashboard): string | null {
  const now = board.summary ? onTimePercent(board.summary) : null
  const before = board.previous ? onTimePercent(board.previous) : null
  if (now === null || before === null || !board.previous)
    return null
  const gap = now - before
  const than = `qu'au cycle ${board.previous.cycle_number}`
  if (gap === 0)
    return `Ponctualité : comme au cycle ${board.previous.cycle_number}`
  const points = `${Math.abs(gap)} point${Math.abs(gap) > 1 ? 's' : ''}`
  return gap > 0 ? `Ponctualité : ${points} de mieux ${than}` : `Ponctualité : ${points} de moins ${than}`
}

/** Whole days since a share is owed, counted on the Douala calendar; null when nothing is. */
export function owedDays(m: BureauMember, now: Date = new Date()): number | null {
  if (!m.owed || !m.owed_since)
    return null
  const day = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Douala' }).format(d)
  const gap = Date.parse(`${day(now)}T00:00:00Z`) - Date.parse(`${day(new Date(m.owed_since))}T00:00:00Z`)
  return Math.max(0, Math.round(gap / 86_400_000))
}

/** "Pot donné", "Pot à donner" once every share is in, else nothing (as in the app). */
export function handoverLabel(r: BureauRound): string | null {
  if (r.handed_over)
    return 'Pot donné'
  // Every share is in and the treasurer still holds the pot.
  return r.handed_over === false && collectedPercent(r) >= 100 ? 'Pot à donner' : null
}

/** "depuis 2 j", "depuis 5 h": how long the oldest declared payment has waited. */
export function pendingWait(oldestAt: string | null, now: Date = new Date()): string | null {
  if (!oldestAt)
    return null
  const hours = Math.max(0, (now.getTime() - Date.parse(oldestAt)) / 3_600_000)
  // Whole days past the first one: a wait reads "2 j", never "2,1 j".
  return confirmationDelay(hours >= 24 ? Math.floor(hours / 24) * 24 : hours).replace(',0', '')
}

/** "depuis 12 jours", "depuis aujourd'hui", worded as in the app; null when nothing is owed. */
export function owedSince(m: BureauMember, now: Date = new Date()): string | null {
  const days = owedDays(m, now)
  if (days === null)
    return null
  if (days === 0)
    return 'depuis aujourd\'hui'
  return days === 1 ? 'depuis 1 jour' : `depuis ${days} jours`
}

/** "2 ont déjà payé : A., B. • 15 000 XAF"; null when nobody paid ahead. */
export function paidAheadLine(
  paid: { name: string, amount: number }[] | undefined,
  currency = 'XAF',
): string | null {
  if (!paid?.length)
    return null
  const total = paid.reduce((sum, p) => sum + p.amount, 0)
  const who = paid.length > 1 ? `${paid.length} ont déjà payé` : '1 a déjà payé'
  return `${who} : ${paid.map(p => p.name).join(', ')} • ${formatAmount(total, currency)}`
}
