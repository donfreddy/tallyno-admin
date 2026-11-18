import { describe, expect, it } from 'vitest'

import type { NavGroup } from '../types'

import { filterNavByPermission } from '../filter-nav'

const groups: NavGroup[] = [
  { title: 'A', items: [{ title: 'Dashboard', url: '/dashboard', requires: 'dashboard.read' }, { title: 'Libre', url: '/free' }] },
  { title: 'B', items: [{ title: 'Paiements', url: '/payments', requires: 'payments.read' }] },
  { title: 'C', items: [{ title: 'Admins', url: '/admins', requires: 'admins.manage' }] },
]

describe('filterNavByPermission', () => {
  it('keeps what the admin may open and an entry without requirement', () => {
    const result = filterNavByPermission(groups, p => p === 'dashboard.read')
    expect(result.map(g => g.title)).toEqual(['A'])
    expect(result[0].items.map(i => i.title)).toEqual(['Dashboard', 'Libre'])
  })

  it('drops a group left empty and keeps the order', () => {
    const result = filterNavByPermission(groups, p => p === 'payments.read' || p === 'admins.manage')
    expect(result.map(g => g.title)).toEqual(['A', 'B', 'C'])
    expect(result[0].items.map(i => i.title)).toEqual(['Libre'])
    expect(filterNavByPermission(groups, () => false).map(g => g.title)).toEqual(['A'])
  })

  it('does not mutate its input', () => {
    filterNavByPermission(groups, () => false)
    expect(groups[0].items).toHaveLength(2)
  })
})
