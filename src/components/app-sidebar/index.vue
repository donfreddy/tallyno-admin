<script lang="ts" setup>
import { storeToRefs } from 'pinia'

import { useSidebar } from '@/composables/use-sidebar'
import { useAuthStore } from '@/stores/auth'
import { maskPhone } from '@/utils/phone'

import type { User } from './types'

import NavFooter from './nav-footer.vue'
import NavHeader from './nav-header.vue'
import NavItems from './nav-items.vue'

const { navData } = useSidebar()
const { phone } = storeToRefs(useAuthStore())

const user = computed<User>(() => ({
  name: 'Administrateur',
  phone: phone.value ? maskPhone(phone.value) : '',
  avatar: '',
}))
</script>

<template>
  <UiSidebar collapsible="icon" class="z-50">
    <UiSidebarHeader>
      <NavHeader />
    </UiSidebarHeader>

    <UiSidebarContent>
      <NavItems :nav-main="navData" />
    </UiSidebarContent>

    <UiSidebarFooter>
      <NavFooter :user="user" />
    </UiSidebarFooter>

    <UiSidebarRail />
  </UiSidebar>
</template>
