import type { LucideProps } from '@lucide/vue'
import type { FunctionalComponent } from 'vue'

import type { AdminPermission } from '@/constants/permissions'

type NavIcon = FunctionalComponent<LucideProps, Record<any, any>, any, Record<any, any>>

interface BaseNavItem {
  title: string
  icon?: NavIcon
  /** Permission an admin needs to see this entry (see src/constants/permissions.ts). */
  requires?: AdminPermission
  /** Count shown next to the title (for example items waiting in the inbox). Hidden when 0 or missing. */
  badge?: number
}

export type NavItem
  = | BaseNavItem & {
    items: (BaseNavItem & { url?: string })[]
    url?: never
    isActive?: boolean
  } | BaseNavItem & {
    url: string
    items?: never
  }

export interface NavGroup {
  title: string
  items: NavItem[]
}

export interface User {
  name: string
  avatar: string
  phone: string
}

export interface Team {
  name: string
  logo: NavIcon
  plan: string
}

export interface SidebarData {
  user: User
  navMain: NavGroup[]
}
