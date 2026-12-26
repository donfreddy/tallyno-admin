import type { AppPlatform, InstalledVersionRow } from '@/services/api/platform.api'

import { count } from '@/utils/format'

export const PLATFORM_LABELS: Record<AppPlatform, string> = { ANDROID: 'Android', IOS: 'iOS' }

/** `x.y.z` as the API writes it, the build number not allowed. */
export function parseVersion(text: string): [number, number, number] | null {
  const m = /^(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/.exec(text.trim())
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

/** Negative when a is older than b. Numeric: 1.10.0 is newer than 1.9.0. */
export function compareVersions(a: [number, number, number], b: [number, number, number]): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
}

export interface BlockedAccounts {
  /** Active accounts of this platform on a version below the candidate. */
  known: number
  /** Active accounts on an app too old to say its build: blocked if they are on this platform. */
  unknown: number
}

/** Who a minimum version of `candidate` on `platform` would block, from the installed versions. */
export function blockedAccounts(rows: InstalledVersionRow[], platform: AppPlatform, candidate: string): BlockedAccounts | null {
  const target = parseVersion(candidate)
  if (!target) {
    return null
  }
  let known = 0
  let unknown = 0
  for (const row of rows) {
    if (row.platform === null || row.version === null) {
      unknown += row.accounts
      continue
    }
    const version = parseVersion(row.version)
    if (row.platform === platform && version && compareVersions(version, target) < 0) {
      known += row.accounts
    }
  }
  return { known, unknown }
}

/** « 14 comptes actifs seraient bloqués en passant la version minimale Android à 1.9.0. » */
export function impactSentence(platform: AppPlatform, candidate: string, blocked: BlockedAccounts): string {
  const where = `en passant la version minimale ${PLATFORM_LABELS[platform]} à ${candidate.trim()}`
  const head = blocked.known === 0
    ? `Aucun compte actif ne serait bloqué ${where}`
    : `${count(blocked.known, 'compte actif', 'comptes actifs')} ${blocked.known >= 2 ? 'seraient bloqués' : 'serait bloqué'} ${where}`
  return blocked.unknown === 0
    ? `${head}.`
    : `${head}, plus jusqu'à ${blocked.unknown} sur une version trop ancienne pour l'indiquer.`
}

/** The version to try first: the latest one when set, else the newest seen on the platform. */
export function defaultCandidate(rows: InstalledVersionRow[], platform: AppPlatform, latest: string | null): string {
  if (latest && parseVersion(latest)) {
    return latest
  }
  const seen = rows
    .filter(r => r.platform === platform && r.version && parseVersion(r.version))
    .map(r => r.version!)
    .sort((a, b) => compareVersions(parseVersion(b)!, parseVersion(a)!))
  return seen[0] ?? ''
}
