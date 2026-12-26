import {
  BadgePercentIcon,
  BookOpenCheckIcon,
  CreditCardIcon,
  GiftIcon,
  HandCoinsIcon,
  InboxIcon,
  LayersIcon,
  LayoutDashboardIcon,
  MessageSquareIcon,
  ServerCogIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  UsersIcon,
} from '@lucide/vue'

import type { NavGroup } from '@/components/app-sidebar/types'

import { filterNavByPermission } from '@/components/app-sidebar/filter-nav'
import { useInboxQuery } from '@/services/api/inbox.api'
import { useAuthStore } from '@/stores/auth'

/**
 * Navigation, see docs/ADMIN_DESIGN.md section 3. Each entry says which permission it needs and the
 * menu only shows what the signed-in admin may open (the API sends the permission list).
 * The inbox entry carries a live count.
 */
export function useSidebar() {
  const inbox = useInboxQuery()
  const auth = useAuthStore()

  const navData = computed<NavGroup[]>(() => filterNavByPermission([
    {
      title: 'Pilotage',
      items: [
        { title: 'Tableau de bord', url: '/dashboard', icon: LayoutDashboardIcon, requires: 'dashboard.read' },
        { title: 'À traiter', url: '/inbox', icon: InboxIcon, requires: 'inbox.read', badge: inbox.data.value?.total },
      ],
    },
    {
      title: 'Utilisateurs et groupes',
      items: [
        { title: 'Utilisateurs', url: '/users', icon: UsersIcon, requires: 'users.read' },
        { title: 'Groupes', url: '/groups', icon: LayersIcon, requires: 'groups.read' },
      ],
    },
    {
      title: 'Finance',
      items: [
        { title: 'Paiements', url: '/payments', icon: CreditCardIcon, requires: 'payments.read' },
        { title: 'Remboursements', url: '/refunds', icon: HandCoinsIcon, requires: 'payments.read' },
        { title: 'Codes promo', url: '/vouchers', icon: BadgePercentIcon, requires: 'vouchers.read' },
        { title: 'Parrainage', url: '/referral', icon: GiftIcon, requires: 'referral.read' },
      ],
    },
    {
      title: 'Communication',
      items: [
        { title: 'SMS et notifications', url: '/sms', icon: MessageSquareIcon, requires: 'comms.read' },
      ],
    },
    {
      title: 'Configuration',
      items: [
        { title: 'Grille de frais', url: '/fee-grids', icon: SlidersHorizontalIcon, requires: 'fees.read' },
        { title: 'Plateforme', url: '/platform', icon: ServerCogIcon, requires: 'platform.read' },
        { title: 'Administrateurs', url: '/admins', icon: ShieldCheckIcon, requires: 'admins.manage' },
      ],
    },
    {
      title: 'Audit',
      items: [
        { title: 'Journal d\'audit', url: '/audit', icon: BookOpenCheckIcon, requires: 'audit.read' },
      ],
    },
  ], permission => auth.can(permission)))

  return {
    navData,
  }
}
