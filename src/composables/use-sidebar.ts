import {
  CreditCardIcon,
  LayoutDashboardIcon,
  TicketIcon,
  UsersIcon,
} from '@lucide/vue'

import type { NavGroup } from '@/components/app-sidebar/types'

/**
 * P1 navigation. Entries for later phases (groups, inbox, SMS, fee grid,
 * audit) are added with their pages, see docs/ADMIN_DESIGN.md section 3.
 */
export function useSidebar() {
  const navData = ref<NavGroup[]>([
    {
      title: 'Pilotage',
      items: [
        { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboardIcon },
      ],
    },
    {
      title: 'Utilisateurs',
      items: [
        { title: 'Utilisateurs', url: '/users', icon: UsersIcon },
      ],
    },
    {
      title: 'Finance',
      items: [
        { title: 'Paiements', url: '/payments', icon: CreditCardIcon },
        { title: 'Codes promo', url: '/vouchers', icon: TicketIcon },
      ],
    },
  ])

  return {
    navData,
  }
}
