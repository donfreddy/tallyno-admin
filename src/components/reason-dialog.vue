<script setup lang="ts">
import ConfirmDialog from '@/components/confirm-dialog.vue'
import { isValidReason } from '@/utils/admin-reason'

withDefaults(defineProps<{
  title: string
  description: string
  confirmText: string
  loading?: boolean
  /** When false the reason is optional (still sent when typed). */
  required?: boolean
}>(), { required: true })

const emit = defineEmits<{ (e: 'confirm', reason: string): void }>()
const open = defineModel<boolean>('open', { default: false })

const reason = ref('')
watch(open, (value) => {
  if (value) {
    reason.value = ''
  }
})
</script>

<template>
  <ConfirmDialog
    v-model:open="open"
    :is-loading="loading"
    :disabled="required && !isValidReason(reason)"
    cancel-button-text="Annuler"
    :confirm-button-text="confirmText"
    @confirm="emit('confirm', reason)"
  >
    <template #title>
      {{ title }}
    </template>
    <template #description>
      <p>{{ description }}</p>
    </template>
    <div class="grid gap-2">
      <UiLabel for="reason-input">
        {{ required ? 'Motif (obligatoire)' : 'Motif (facultatif)' }}
      </UiLabel>
      <UiInput id="reason-input" v-model="reason" placeholder="Ex. demande reçue par WhatsApp le 18/11" />
      <p class="text-xs text-muted-foreground">
        Enregistré dans le journal d'audit. N'y mettez aucun numéro de téléphone.
      </p>
    </div>
  </ConfirmDialog>
</template>
