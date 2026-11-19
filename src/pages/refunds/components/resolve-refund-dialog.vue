<script setup lang="ts">
import type { RefundItem } from '@/services/api/refunds.api'

import ConfirmDialog from '@/components/confirm-dialog.vue'
import { isValidReason } from '@/utils/admin-reason'
import { formatAmount } from '@/utils/format'

const props = defineProps<{
  refund: RefundItem | null
  outcome: 'REFUNDED' | 'WAIVED'
  loading?: boolean
}>()

const emit = defineEmits<{ (e: 'confirm', payload: { reference: string, reason: string }): void }>()
const open = defineModel<boolean>('open', { default: false })

const reference = ref('')
const reason = ref('')
watch(open, (value) => {
  if (value) {
    reference.value = ''
    reason.value = ''
  }
})

const needsReference = computed(() => props.outcome === 'REFUNDED')
const canSubmit = computed(() => isValidReason(reason.value) && (!needsReference.value || reference.value.trim().length >= 3))
</script>

<template>
  <ConfirmDialog
    v-model:open="open"
    :destructive="outcome === 'WAIVED'"
    :is-loading="loading"
    :disabled="!canSubmit"
    cancel-button-text="Annuler"
    :confirm-button-text="outcome === 'REFUNDED' ? 'Marquer comme remboursé' : 'Abandonner le remboursement'"
    @confirm="emit('confirm', { reference: reference.trim(), reason: reason.trim() })"
  >
    <template #title>
      {{ outcome === 'REFUNDED' ? 'Marquer ce remboursement comme fait ?' : 'Abandonner ce remboursement ?' }}
    </template>
    <template #description>
      <p v-if="refund">
        <template v-if="outcome === 'REFUNDED'">
          Tallyno ne déplace pas d'argent : faites d'abord le remboursement de {{ formatAmount(refund.amount, refund.currency) }} par Mobile Money, puis indiquez la référence ici.
        </template>
        <template v-else>
          L'utilisateur ne sera pas remboursé de {{ formatAmount(refund.amount, refund.currency) }}. Gardez cette décision pour un cas exceptionnel, elle est tracée dans le journal d'audit.
        </template>
      </p>
    </template>
    <div class="grid gap-4">
      <div v-if="needsReference" class="grid gap-2">
        <UiLabel for="refund-reference">
          Référence du remboursement Mobile Money
        </UiLabel>
        <UiInput id="refund-reference" v-model="reference" placeholder="Ex. identifiant de la transaction" />
      </div>
      <div class="grid gap-2">
        <UiLabel for="refund-reason">
          Motif (obligatoire)
        </UiLabel>
        <UiInput id="refund-reason" v-model="reason" placeholder="Ex. Pass payé deux fois, vérifié avec l'opérateur" />
        <p class="text-xs text-muted-foreground">
          Enregistré dans le journal d'audit. N'y mettez aucun numéro de téléphone.
        </p>
      </div>
    </div>
  </ConfirmDialog>
</template>
