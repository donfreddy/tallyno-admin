<script lang="ts" setup>
import type { NavGroup } from './types'

import NavItemsCollapsible from './nav-items-collapsible.vue'

const { navMain } = defineProps<{
  navMain: NavGroup[]
}>()
</script>

<template>
  <NavItemsCollapsible :nav-main="navMain" />
</template>
