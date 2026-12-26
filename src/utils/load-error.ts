import { ApiError } from '@/services/api-client'

/** A 404 on a list: the API answers every admin list, so its address is wrong. */
export const LIST_NOT_FOUND = 'Liste introuvable sur le serveur. Vérifiez l\'adresse de l\'API dans la configuration.'

/** A 404 on a page that is not a list (platform, fee grid, referral). */
export const PAGE_NOT_FOUND = 'Page introuvable sur le serveur. Vérifiez l\'adresse de l\'API dans la configuration.'

/**
 * What to say when a screen cannot load: [notFound] on a 404, the API's own
 * sentence on any other answer, a short fallback when there was no answer.
 */
export function loadErrorText(e: unknown, notFound = LIST_NOT_FOUND): string | null {
  if (!e)
    return null
  if (e instanceof ApiError)
    return e.status === 404 ? notFound : e.message
  return 'Chargement impossible.'
}
