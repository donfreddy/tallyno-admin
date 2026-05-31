import {
  BadgeHelpIcon,
  BellDotIcon,
  CreditCardIcon,
  GlobeIcon,
  LayoutDashboardIcon,
  ListTodoIcon,
  PaletteIcon,
  PictureInPicture2Icon,
  SettingsIcon,
  UserIcon,
  UsersIcon,
  WrenchIcon,
} from '@lucide/vue'

import type { NavGroup } from '@/components/app-sidebar/types'

export function useSidebar() {
  const settingsNavItems = [
    { title: 'Profile', url: '/settings/', icon: UserIcon },
    { title: 'Account', url: '/settings/account', icon: WrenchIcon },
    { title: 'Appearance', url: '/settings/appearance', icon: PaletteIcon },
    { title: 'Notifications', url: '/settings/notifications', icon: BellDotIcon },
    { title: 'Display', url: '/settings/display', icon: PictureInPicture2Icon },
  ]

  const navData = ref<NavGroup[]> ([
    {
      title: 'General',
      items: [
        { title: 'Dashboard', url: '/dashboard', icon: LayoutDashboardIcon },
        { title: 'Users', url: '/users', icon: UsersIcon },
        { title: 'Tasks', url: '/tasks', icon: ListTodoIcon },
      ],
    },
    {
      title: 'Other',
      items: [
        { title: 'Settings', items: settingsNavItems, icon: SettingsIcon },
        { title: 'Help Center', url: '/help-center', icon: BadgeHelpIcon },
        { title: 'Website', url: 'https://www.tallyno.com', icon: GlobeIcon },
      ],
    },
  ])

  const otherPages = ref<NavGroup[]>([
    {
      title: 'Other',
      items: [
        { title: 'Plans & Pricing', icon: CreditCardIcon, url: '/billing' },
      ],
    },
  ])

  return {
    navData,
    otherPages,
    settingsNavItems,
  }
}
