<script setup lang="ts">
import type { PaginationMeta } from '@/services/types/response.type'

import { count } from '@/utils/format'

const props = defineProps<{
  pagination: PaginationMeta | undefined
  busy?: boolean
  /** The noun in the singular; [nounPlural] when it is not noun + "s". */
  noun?: string
  nounPlural?: string
}>()

const page = defineModel<number>('page', { required: true })
</script>

<template>
  <div v-if="pagination && pagination.total_items > 0" class="flex items-center justify-between gap-2">
    <span class="text-sm text-muted-foreground">
      {{ count(pagination.total_items, props.noun ?? 'résultat', props.nounPlural) }}, page {{ pagination.current_page }} sur {{ Math.max(pagination.total_pages, 1) }}
    </span>
    <div class="flex gap-2">
      <UiButton variant="outline" size="sm" :disabled="!pagination.has_previous || busy" @click="page -= 1">
        Précédent
      </UiButton>
      <UiButton variant="outline" size="sm" :disabled="!pagination.has_next || busy" @click="page += 1">
        Suivant
      </UiButton>
    </div>
  </div>
</template>
