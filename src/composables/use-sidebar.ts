import {
  CreditCardIcon,
  GiftIcon,
  InboxIcon,
  LayersIcon,
  LayoutDashboardIcon,
  MessageSquareIcon,
  TicketIcon,
  UsersIcon,
} from '@lucide/vue'

import type { NavGroup } from '@/components/app-sidebar/types'

import { useInboxQuery } from '@/services/api/inbox.api'

/**
 * Navigation as of P2, see docs/ADMIN_DESIGN.md section 3. Not yet built: fee grid,
 * platform flags and the audit journal page. The inbox entry carries a live count.
 */
export function useSidebar() {
  const inbox = useInboxQuery()

  const navData = computed<NavGroup[]>(() => [
    {
      title: 'Pilotage',
      items: [
        { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboardIcon },
        { title: 'À traiter', url: '/inbox', icon: InboxIcon, badge: inbox.data.value?.total },
      ],
    },
    {
      title: 'Utilisateurs et groupes',
      items: [
        { title: 'Utilisateurs', url: '/users', icon: UsersIcon },
        { title: 'Groupes', url: '/groups', icon: LayersIcon },
      ],
    },
    {
      title: 'Finance',
      items: [
        { title: 'Paiements', url: '/payments', icon: CreditCardIcon },
        { title: 'Codes promo', url: '/vouchers', icon: TicketIcon },
        { title: 'Parrainage', url: '/referral', icon: GiftIcon },
      ],
    },
    {
      title: 'Communication',
      items: [
        { title: 'SMS et notifications', url: '/sms', icon: MessageSquareIcon },
      ],
    },
  ])

  return {
    navData,
  }
}
