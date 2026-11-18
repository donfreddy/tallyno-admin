<script setup lang="ts">
import { toast } from 'vue-sonner'

import type { AdminPayment, PaymentStatus } from '@/services/api/payments.api'

import ConfirmDialog from '@/components/confirm-dialog.vue'
import { BasicPage } from '@/components/global-layout'
import { ApiError } from '@/services/api-client'
import { usePaymentsQuery, useResolvePayment } from '@/services/api/payments.api'
import { formatAmount, formatDateTime } from '@/utils/format'

import { describePayment, STATUS_LABELS } from './utils/labels'

const PAGE_SIZE = 20

const tab = ref<'pending' | 'all'>('pending')
const page = ref(1)
watch(tab, () => {
  page.value = 1
})

const status = computed<PaymentStatus | undefined>(() => (tab.value === 'pending' ? 'PENDING' : undefined))
const { data, isLoading, isFetching, error, refetch } = usePaymentsQuery(() => ({
  status: status.value,
  page: page.value,
  page_size: PAGE_SIZE,
}))
const { mutateAsync: resolve, isPending: isResolving } = useResolvePayment()

const items = computed(() => data.value?.items ?? [])
const pagination = computed(() => data.value?.pagination)

// Confirming the last row of page N empties it: fall back to the last page that exists.
watch(pagination, (p) => {
  if (p && page.value > Math.max(p.total_pages, 1)) {
    page.value = Math.max(p.total_pages, 1)
  }
})

const target = ref<{ payment: AdminPayment, outcome: 'confirm' | 'fail' } | null>(null)
const dialogOpen = computed({
  get: () => target.value !== null,
  set: (open) => {
    if (!open) {
      target.value = null
    }
  },
})

const errorText = computed(() => {
  const e = error.value
  if (!e) {
    return null
  }
  return e instanceof ApiError && e.status === 404
    ? 'Le serveur ne propose pas encore la liste des paiements (GET /admin/payments).'
    : e instanceof ApiError ? e.message : 'Chargement impossible.'
})

async function run() {
  const current = target.value
  if (!current) {
    return
  }
  try {
    await resolve({ id: current.payment.id, outcome: current.outcome })
    toast.success(current.outcome === 'confirm' ? 'Paiement confirmé.' : 'Paiement marqué en échec.')
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Action impossible.')
  }
}
</script>

<template>
  <BasicPage
    title="Paiements"
    description="Confirmation manuelle des paiements Pass et abonnements."
    sticky
  >
    <UiTabs v-model="tab" class="w-full">
      <UiTabsList>
        <UiTabsTrigger value="pending">
          À confirmer
        </UiTabsTrigger>
        <UiTabsTrigger value="all">
          Tous
        </UiTabsTrigger>
      </UiTabsList>
    </UiTabs>

    <UiCard class="mt-4">
      <UiCardContent class="px-0 overflow-x-auto">
        <UiTable>
          <UiTableHeader>
            <UiTableRow>
              <UiTableHead>Date</UiTableHead>
              <UiTableHead>Utilisateur</UiTableHead>
              <UiTableHead>Achat</UiTableHead>
              <UiTableHead class="text-right">
                Montant
              </UiTableHead>
              <UiTableHead>Référence</UiTableHead>
              <UiTableHead>Statut</UiTableHead>
              <UiTableHead />
            </UiTableRow>
          </UiTableHeader>
          <UiTableBody>
            <UiTableRow v-if="isLoading">
              <UiTableCell colspan="7" class="text-center text-muted-foreground">
                Chargement...
              </UiTableCell>
            </UiTableRow>
            <UiTableRow v-else-if="errorText">
              <UiTableCell colspan="7" class="text-center">
                <span class="text-destructive">{{ errorText }}</span>
                <UiButton variant="link" @click="refetch()">
                  Réessayer
                </UiButton>
              </UiTableCell>
            </UiTableRow>
            <UiTableRow v-else-if="!items.length">
              <UiTableCell colspan="7" class="text-center text-muted-foreground">
                {{ tab === 'pending' ? 'Aucun paiement à confirmer.' : 'Aucun paiement.' }}
              </UiTableCell>
            </UiTableRow>
            <UiTableRow v-for="p in items" :key="p.id">
              <UiTableCell class="text-muted-foreground whitespace-nowrap">
                {{ formatDateTime(p.created_at) }}
              </UiTableCell>
              <UiTableCell class="whitespace-nowrap">
                <div class="font-medium">
                  {{ p.user_name ?? 'Sans nom' }}
                </div>
                <div class="font-mono text-xs text-muted-foreground">
                  {{ p.user_phone_masked }}
                </div>
              </UiTableCell>
              <UiTableCell class="whitespace-nowrap">
                {{ describePayment(p) }}
                <div v-if="p.voucher_code" class="text-xs text-muted-foreground">
                  Code {{ p.voucher_code }}
                </div>
              </UiTableCell>
              <UiTableCell class="text-right tabular-nums whitespace-nowrap">
                {{ formatAmount(p.amount, p.currency) }}
              </UiTableCell>
              <UiTableCell class="font-mono text-xs">
                {{ p.provider_ref ?? 'Aucune' }}
              </UiTableCell>
              <UiTableCell>
                <UiBadge :variant="STATUS_LABELS[p.status].variant">
                  {{ STATUS_LABELS[p.status].label }}
                </UiBadge>
              </UiTableCell>
              <UiTableCell class="text-right whitespace-nowrap">
                <template v-if="p.status === 'PENDING'">
                  <UiButton size="sm" @click="target = { payment: p, outcome: 'confirm' }">
                    Confirmer
                  </UiButton>
                  <UiButton size="sm" variant="outline" class="ml-2" @click="target = { payment: p, outcome: 'fail' }">
                    Échec
                  </UiButton>
                </template>
              </UiTableCell>
            </UiTableRow>
          </UiTableBody>
        </UiTable>
      </UiCardContent>
      <UiCardFooter v-if="pagination && pagination.total_pages > 1" class="flex items-center justify-between">
        <span class="text-sm text-muted-foreground">
          Page {{ pagination.current_page }} sur {{ pagination.total_pages }}, {{ pagination.total_items }} paiements
        </span>
        <div class="flex gap-2">
          <UiButton variant="outline" size="sm" :disabled="!pagination.has_previous || isFetching" @click="page -= 1">
            Précédent
          </UiButton>
          <UiButton variant="outline" size="sm" :disabled="!pagination.has_next || isFetching" @click="page += 1">
            Suivant
          </UiButton>
        </div>
      </UiCardFooter>
    </UiCard>

    <ConfirmDialog
      v-model:open="dialogOpen"
      :destructive="target?.outcome === 'fail'"
      :is-loading="isResolving"
      cancel-button-text="Annuler"
      :confirm-button-text="target?.outcome === 'confirm' ? 'Confirmer le paiement' : 'Marquer en échec'"
      @confirm="run"
    >
      <template #title>
        {{ target?.outcome === 'confirm' ? 'Confirmer ce paiement ?' : 'Marquer ce paiement en échec ?' }}
      </template>
      <template #description>
        <p v-if="target">
          {{ formatAmount(target.payment.amount, target.payment.currency) }} de
          {{ target.payment.user_name ?? 'cet utilisateur' }} ({{ target.payment.user_phone_masked }}),
          référence {{ target.payment.provider_ref ?? 'aucune' }}.
          {{ target.outcome === 'confirm' ? 'Le Pass ou l\'abonnement sera activé. Action enregistrée dans le journal d\'audit.' : 'Rien ne sera activé. L\'utilisateur pourra réessayer.' }}
        </p>
      </template>
    </ConfirmDialog>
  </BasicPage>
</template>
