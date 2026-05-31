<script lang="ts" setup>
import { GalleryVerticalEndIcon } from '@lucide/vue'
</script>

<template>
  <UiSidebarMenu>
    <UiSidebarMenuItem>
      <div
        class="flex items-center gap-2 px-1 py-1.5 text-left text-sm"
      >
        <div
          class="flex items-center justify-center rounded-lg aspect-square size-8 bg-sidebar-primary text-sidebar-primary-foreground"
        >
          <component :is="GalleryVerticalEndIcon" class="size-4" />
        </div>
        <div class="grid flex-1 text-sm leading-tight text-left">
          <span class="font-semibold truncate">Tallyno</span>
          <span class="text-xs truncate">admin</span>
        </div>
      </div>
    </UiSidebarMenuItem>
  </UiSidebarMenu>
</template>
