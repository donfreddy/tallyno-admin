<script setup lang="ts">
import { toast } from 'vue-sonner'

import ConfirmDialog from '@/components/confirm-dialog.vue'
import { ApiError } from '@/services/api-client'
import { useRevealPhone } from '@/services/api/users.api'
import { isValidReason } from '@/utils/admin-reason'

const props = defineProps<{ userId: string }>()
const emit = defineEmits<{ (e: 'revealed', phone: string): void }>()
const open = defineModel<boolean>('open', { default: false })

const reason = ref('')
const { mutateAsync, isPending } = useRevealPhone(() => props.userId)

watch(open, (value) => {
  if (value) {
    reason.value = ''
  }
})

async function run() {
  try {
    emit('revealed', await mutateAsync({ reason: reason.value }))
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Affichage impossible.')
  }
}
</script>

<template>
  <ConfirmDialog
    v-model:open="open"
    :is-loading="isPending"
    :disabled="!isValidReason(reason)"
    cancel-button-text="Annuler"
    confirm-button-text="Afficher le numéro"
    @confirm="run"
  >
    <template #title>
      Afficher le numéro complet ?
    </template>
    <template #description>
      <p>Le numéro est une donnée personnelle. Votre motif est enregistré dans le journal d'audit avec votre identité.</p>
    </template>
    <div class="grid gap-2">
      <UiLabel for="reveal-reason">
        Motif (obligatoire)
      </UiLabel>
      <UiInput id="reveal-reason" v-model="reason" placeholder="Ex. demande reçue par WhatsApp le 18/11" />
    </div>
  </ConfirmDialog>
</template>
