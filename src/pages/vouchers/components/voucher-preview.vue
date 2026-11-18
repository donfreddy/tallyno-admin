<script setup lang="ts">
import { ApiError } from '@/services/api-client'
import { usePreviewVoucher } from '@/services/api/vouchers.api'
import { formatAmount } from '@/utils/format'

const code = ref('')
const amount = ref(3500)

const { mutate, data, error, isPending, reset } = usePreviewVoucher()

const errorMessage = computed(() =>
  error.value instanceof ApiError ? error.value.message : error.value ? 'Simulation impossible.' : null,
)

function run() {
  if (!code.value.trim() || amount.value <= 0) {
    return
  }
  mutate({ code: code.value.trim().toUpperCase(), amount: amount.value })
}
</script>

<template>
  <UiCard>
    <UiCardHeader>
      <UiCardTitle>Tester un code</UiCardTitle>
      <UiCardDescription>
        Simulation faite pour votre propre compte : « par utilisateur » et « sans abonnement actif » s'appliquent à votre numéro.
      </UiCardDescription>
    </UiCardHeader>
    <UiCardContent>
      <form class="flex flex-wrap items-end gap-3" @submit.prevent="run">
        <div class="grid gap-2">
          <UiLabel for="p-code">
            Code
          </UiLabel>
          <UiInput id="p-code" v-model="code" class="uppercase" placeholder="FONDATEURS25" @input="reset()" />
        </div>
        <div class="grid gap-2">
          <UiLabel for="p-amount">
            Montant (XAF)
          </UiLabel>
          <UiInput id="p-amount" v-model.number="amount" type="number" min="1" @input="reset()" />
        </div>
        <UiButton type="submit" :disabled="isPending || !code.trim()">
          Calculer
        </UiButton>
      </form>

      <p v-if="errorMessage" class="mt-4 text-sm text-destructive" role="alert">
        {{ errorMessage }}
      </p>
      <p v-else-if="data" class="mt-4 text-sm" aria-live="polite">
        Remise de <strong>{{ formatAmount(data.discount_amount) }}</strong>
        ({{ data.discount_percent }} %), le payeur règle <strong>{{ formatAmount(data.final_amount) }}</strong>.
      </p>
    </UiCardContent>
  </UiCard>
</template>
