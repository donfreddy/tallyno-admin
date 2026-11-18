import type { AdminPermission } from '@/constants/permissions'

import type { NavGroup } from './types'

/** Keeps the entries an admin may open and drops groups left empty. An entry without `requires` is always shown. */
export function filterNavByPermission(groups: NavGroup[], can: (permission: AdminPermission) => boolean): NavGroup[] {
  return groups
    .map(group => ({
      ...group,
      items: group.items.filter(item => !item.requires || can(item.requires)),
    }))
    .filter(group => group.items.length > 0)
}
