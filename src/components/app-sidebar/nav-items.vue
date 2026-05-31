<script lang="ts" setup>
import { useSidebar } from '@/components/ui/sidebar'
import { useSidebarConfigStore } from '@/stores/sidebar-config'

import type { NavGroup } from './types'

import NavItemsCollapsible from './nav-items-collapsible.vue'
import NavItemsVercel from './nav-items-vercel.vue'

const { navMain } = defineProps<{
  navMain: NavGroup[]
}>()

const { state } = useSidebar()
const sidebarConfig = useSidebarConfigStore()

/**
 * Determine which menu mode to use
 * - If sidebar is collapsed, always use collapsible mode (with dropdown for non-mobile)
 * - If sidebar is expanded and vercel mode is enabled, use vercel mode
 * - Otherwise use collapsible mode
 */
const effectiveMode = computed(() => {
  // Vercel mode only works when sidebar is expanded
  if (state.value === 'collapsed') {
    return 'collapsible'
  }
  return sidebarConfig.navigationMode
})
</script>

<template>
  <NavItemsVercel v-if="effectiveMode === 'vercel'" :nav-main="navMain" />
  <NavItemsCollapsible v-else :nav-main="navMain" />
</template>
