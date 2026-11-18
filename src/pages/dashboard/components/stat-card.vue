<script setup lang="ts">
import { ApiError } from '@/services/api-client'

const props = defineProps<{
  title: string
  description?: string
  loading?: boolean
  error?: unknown
}>()

const emit = defineEmits<{ (e: 'retry'): void }>()

const errorText = computed(() => {
  if (!props.error) {
    return null
  }
  return props.error instanceof ApiError ? props.error.message : 'Chargement impossible.'
})
</script>

<template>
  <UiCard>
    <UiCardHeader>
      <UiCardTitle class="text-base">
        {{ title }}
      </UiCardTitle>
      <UiCardDescription v-if="description">
        {{ description }}
      </UiCardDescription>
      <div v-if="$slots.action" class="col-start-2 row-span-2 row-start-1 self-start justify-self-end">
        <slot name="action" />
      </div>
    </UiCardHeader>
    <UiCardContent>
      <div v-if="loading" class="grid gap-2" aria-busy="true">
        <UiSkeleton class="h-6 w-2/3" />
        <UiSkeleton class="h-6 w-1/2" />
      </div>
      <p v-else-if="errorText" class="text-sm text-destructive" role="alert">
        {{ errorText }}
        <UiButton variant="link" class="h-auto p-0 ml-1" @click="emit('retry')">
          Réessayer
        </UiButton>
      </p>
      <slot v-else />
    </UiCardContent>
  </UiCard>
</template>
