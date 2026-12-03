<script setup lang="ts">
import { toast } from 'vue-sonner'

import ConfirmDialog from '@/components/confirm-dialog.vue'
import { ApiError } from '@/services/api-client'
import { useReleaseQuarantine } from '@/services/api/users.api'
import { isValidReason } from '@/utils/admin-reason'

import { normalisePhoneInput } from '../utils/labels'

const open = defineModel<boolean>('open', { default: false })

const phone = ref('')
const reason = ref('')
const { mutateAsync, isPending } = useReleaseQuarantine()
const phoneNumber = computed(() => normalisePhoneInput(phone.value))

watch(open, (value) => {
  if (value) {
    phone.value = ''
    reason.value = ''
  }
})

async function run() {
  if (!phoneNumber.value) {
    return
  }
  try {
    await mutateAsync({ phoneNumber: phoneNumber.value, reason: reason.value })
    toast.success('Quarantaine levée. Le numéro peut ouvrir un compte dès maintenant.')
    open.value = false
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Action impossible.')
  }
}
</script>

<template>
  <ConfirmDialog
    v-model:open="open"
    :is-loading="isPending"
    :disabled="!phoneNumber || !isValidReason(reason)"
    cancel-button-text="Annuler"
    confirm-button-text="Lever la quarantaine"
    @confirm="run"
  >
    <template #title>
      Lever la quarantaine d'un numéro ?
    </template>
    <template #description>
      <p>
        Un numéro libéré (compte supprimé, numéro retiré) attend 180 jours avant qu'un autre compte le prenne. À lever seulement quand le nouveau titulaire est vérifié, par exemple la même personne qui revient. Action enregistrée dans le journal d'audit.
      </p>
    </template>
    <div class="grid gap-3">
      <div class="grid gap-2">
        <UiLabel for="quarantine-phone">
          Numéro complet
        </UiLabel>
        <UiInput id="quarantine-phone" v-model="phone" inputmode="tel" placeholder="+237 6XX XX XX XX" />
        <p v-if="phone && !phoneNumber" class="text-xs text-destructive">
          Numéro au format international attendu, avec l'indicatif.
        </p>
      </div>
      <div class="grid gap-2">
        <UiLabel for="quarantine-reason">
          Motif (obligatoire)
        </UiLabel>
        <UiInput id="quarantine-reason" v-model="reason" placeholder="Ex. ancien compte supprimé, revient le 18/11" />
        <p class="text-xs text-muted-foreground">
          N'y mettez pas le numéro : il est déjà enregistré, masqué.
        </p>
      </div>
    </div>
  </ConfirmDialog>
</template>
