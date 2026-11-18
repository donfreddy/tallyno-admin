<script setup lang="ts">
import type { Delta } from '../utils/stats'

import { formatDelta } from '../utils/stats'

const props = defineProps<{
  label: string
  value?: number | string
  delta?: Delta | null
  hint?: string
  loading?: boolean
  to?: string
}>()

const deltaClass = computed(() => {
  if (!props.delta || props.delta.direction === 'flat') {
    return 'text-muted-foreground'
  }
  return props.delta.direction === 'up' ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'
})
</script>

<template>
  <component :is="to ? 'RouterLink' : 'div'" :to="to" class="block">
    <UiCard :class="to ? 'transition-colors hover:bg-muted/50' : ''">
      <UiCardContent class="grid gap-1">
        <div class="text-sm text-muted-foreground">
          {{ label }}
        </div>
        <UiSkeleton v-if="loading" class="h-8 w-20" />
        <div v-else class="text-3xl font-semibold tracking-tight tabular-nums">
          {{ typeof value === 'number' ? value.toLocaleString('fr-FR') : (value ?? '-') }}
        </div>
        <div v-if="delta" class="text-xs" :class="deltaClass">
          {{ formatDelta(delta) }} vs période précédente
        </div>
        <div v-else-if="hint" class="text-xs text-muted-foreground">
          {{ hint }}
        </div>
      </UiCardContent>
    </UiCard>
  </component>
</template>
