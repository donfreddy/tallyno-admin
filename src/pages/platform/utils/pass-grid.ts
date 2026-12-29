import type { PassTier } from '@/services/api/platform.api'

/**
 * The size a tier covers, read with the tier before it: "Jusqu'à 12 tours",
 * "13 à 25 tours", "26 tours et plus". `up_to` is null on the open tier; a
 * grid of that single tier covers every size.
 */
export function tierLabel(tiers: PassTier[], index: number): string {
  const from = index === 0 ? 1 : (tiers[index - 1]!.up_to ?? 0) + 1
  const upTo = tiers[index]!.up_to
  if (upTo === null)
    return index === 0 ? 'Toutes les tailles' : `${from} tours et plus`
  if (index === 0)
    return `Jusqu'à ${upTo} tours`
  return `${from} à ${upTo} tours`
}

/**
 * The tontines one organizer may run at once, and whether that cap is
 * applied: it stays off until the Pro is sold. An older API does not say.
 */
export function tontineCapLabel(max: number, applied?: boolean): string {
  if (applied === undefined)
    return String(max)
  return applied
    ? `${max} • appliqué`
    : `${max} • pas appliqué tant que le Pro n'est pas vendu`
}
