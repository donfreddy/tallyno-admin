import { useSidebar } from '@/composables/use-sidebar'

import type { SidebarData, User } from '../types'

const user: User = {
  name: 'admin',
  phone: '+237 6 71 84 27 01',
  avatar: '/avatars/shadcn.jpg',
}

const { navData } = useSidebar()

export const sidebarData: SidebarData = {
  user,
  navMain: navData.value!,
}
