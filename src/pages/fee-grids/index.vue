<script setup lang="ts">
import { PlusIcon } from '@lucide/vue'

import type { FeeGridSet } from '@/services/api/fees.api'

import { BasicPage } from '@/components/global-layout'
import { ApiError } from '@/services/api-client'
import { useFeeGridsQuery } from '@/services/api/fees.api'
import { formatAmount, formatDateTime } from '@/utils/format'

import PublishFeeGrid from './components/publish-fee-grid.vue'
import { formatBasisPoints } from './utils/brackets'

const auth = useAuthStore()
const history = useUrlState<'' | 'true'>('history', '', ['', 'true'])

const { data, isLoading, error, refetch } = useFeeGridsQuery(() => ({ include_history: history.value === 'true' || undefined }))

const publishing = ref(false)
const base = ref<FeeGridSet | null>(null)

function openPublish(set: FeeGridSet | null) {
  base.value = set
  publishing.value = true
}

function status(set: FeeGridSet): { label: string, variant: 'default' | 'secondary' | 'outline' } {
  if (set.is_active) {
    return { label: 'Active', variant: 'default' }
  }
  return new Date(set.effective_at).getTime() > Date.now()
    ? { label: 'Programmée', variant: 'secondary' }
    : { label: 'Expirée', variant: 'outline' }
}

const errorText = computed(() => {
  const e = error.value
  return !e ? null : e instanceof ApiError && e.status === 404 ? 'Le serveur ne propose pas encore la grille de frais.' : e instanceof ApiError ? e.message : 'Chargement impossible.'
})
</script>

<template>
  <BasicPage
    title="Grille de frais Mobile Money"
    description="Frais de transfert par pays et opérateur. Une nouvelle version remplace l'ancienne à une date donnée, rien n'est modifié sur place."
    sticky
  >
    <template #actions>
      <label class="flex items-center gap-2 text-sm">
        <UiCheckbox :model-value="history === 'true'" @update:model-value="history = $event === true ? 'true' : ''" />
        Voir l'historique
      </label>
      <UiButton v-if="auth.can('fees.write')" @click="openPublish(null)">
        <PlusIcon />Nouvelle version
      </UiButton>
    </template>

    <p v-if="isLoading" class="text-muted-foreground">
      Chargement...
    </p>
    <p v-else-if="errorText" class="text-destructive" role="alert">
      {{ errorText }}
      <UiButton variant="link" class="h-auto p-0 ml-1" @click="refetch()">
        Réessayer
      </UiButton>
    </p>
    <p v-else-if="!data?.length" class="text-muted-foreground">
      Aucune grille. Publiez la première avec « Nouvelle version ».
    </p>

    <div v-else class="grid gap-4">
      <UiCard v-for="set in data" :key="`${set.country}-${set.operator}-${set.effective_at}`">
        <UiCardHeader>
          <UiCardTitle class="flex items-center gap-2 text-base">
            {{ set.country }}, {{ set.operator }}
            <UiBadge :variant="status(set).variant">
              {{ status(set).label }}
            </UiBadge>
          </UiCardTitle>
          <UiCardDescription>
            Applicable depuis le {{ formatDateTime(set.effective_at) }}<template v-if="set.expired_at">
              , jusqu'au {{ formatDateTime(set.expired_at) }}
            </template>
          </UiCardDescription>
          <div v-if="auth.can('fees.write') && set.is_active" class="col-start-2 row-span-2 row-start-1 self-start justify-self-end">
            <UiButton variant="outline" size="sm" @click="openPublish(set)">
              Partir de cette grille
            </UiButton>
          </div>
        </UiCardHeader>
        <UiCardContent class="px-0 overflow-x-auto">
          <UiTable>
            <UiTableHeader>
              <UiTableRow>
                <UiTableHead>Montant de la part</UiTableHead>
                <UiTableHead>Type</UiTableHead>
                <UiTableHead class="text-right">
                  Frais
                </UiTableHead>
              </UiTableRow>
            </UiTableHeader>
            <UiTableBody>
              <UiTableRow v-for="b in set.brackets" :key="b.min_amount">
                <UiTableCell class="tabular-nums whitespace-nowrap">
                  {{ formatAmount(b.min_amount) }} à {{ b.max_amount === null ? 'sans limite' : formatAmount(b.max_amount) }}
                </UiTableCell>
                <UiTableCell>{{ b.fee_type === 'FIXED' ? 'Fixe' : 'Pourcentage' }}</UiTableCell>
                <UiTableCell class="text-right tabular-nums">
                  {{ b.fee_type === 'FIXED' ? formatAmount(b.fee_value) : formatBasisPoints(b.fee_value) }}
                </UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </UiCardContent>
      </UiCard>
    </div>

    <UiSheet v-model:open="publishing">
      <UiSheetContent class="sm:max-w-xl overflow-y-auto">
        <UiSheetHeader>
          <UiSheetTitle>Nouvelle version de la grille</UiSheetTitle>
          <UiSheetDescription>
            Les tranches doivent se suivre sans trou ni chevauchement, de 0 jusqu'à une dernière tranche sans limite.
          </UiSheetDescription>
        </UiSheetHeader>
        <PublishFeeGrid :key="`${base?.country}-${base?.operator}-${base?.effective_at}-${publishing}`" :current="base" @done="publishing = false" />
      </UiSheetContent>
    </UiSheet>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: fees.read
</route>
