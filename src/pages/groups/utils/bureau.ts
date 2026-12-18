import type { BureauMember, BureauRound } from '@/services/api/groups.api'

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
