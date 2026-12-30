<script setup lang="ts">
import { DownloadIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'

import type { RefundItem, RefundStatus } from '@/services/api/refunds.api'

import { BasicPage } from '@/components/global-layout'
import SimplePagination from '@/components/simple-pagination.vue'
import { ApiError } from '@/services/api-client'
import { fetchRefunds, useRefundsQuery, useResolveRefund } from '@/services/api/refunds.api'
import { exportFlag } from '@/utils/csv'
import { formatAmount, formatDateTime } from '@/utils/format'
import { loadErrorText } from '@/utils/load-error'

import ResolveRefundDialog from './components/resolve-refund-dialog.vue'
import { REASON_LABELS, refundsCsv } from './utils/labels'

const STATUSES: RefundStatus[] = ['OPEN', 'REFUNDED', 'WAIVED']
const TAB_LABELS: Record<RefundStatus, string> = { OPEN: 'À rembourser', REFUNDED: 'Remboursés', WAIVED: 'Abandonnés' }

const auth = useAuthStore()
const status = useUrlState<RefundStatus>('status', 'OPEN', STATUSES)
const page = ref(1)
watch(status, () => {
  page.value = 1
})

const { data, isLoading, isFetching, error } = useRefundsQuery(() => ({ status: status.value, page: page.value, page_size: 20 }))
const { mutateAsync, isPending } = useResolveRefund()

const STATUS_FILE: Record<RefundStatus, string> = { OPEN: 'remboursements-a-faire', REFUNDED: 'remboursements-faits', WAIVED: 'remboursements-abandonnes' }
const { exporting, run: runExport } = useCsvExport()
function exportCsv() {
  const current = status.value
  void runExport({
    name: STATUS_FILE[current],
    fetchPage: (p, pageSize) => fetchRefunds({ status: current, page: p, page_size: pageSize, ...exportFlag(p) }),
    toRows: refundsCsv,
    keyOf: r => r.id,
  })
}

const target = ref<{ refund: RefundItem, outcome: 'REFUNDED' | 'WAIVED' } | null>(null)
const dialogOpen = computed({
  get: () => target.value !== null,
  set: (open) => {
    if (!open) {
      target.value = null
    }
  },
})

async function resolve(payload: { reference: string, reason: string }) {
  const current = target.value
  if (!current) {
    return
  }
  try {
    await mutateAsync({
      id: current.refund.id,
      outcome: current.outcome,
      reference: current.outcome === 'REFUNDED' ? payload.reference : undefined,
      reason: payload.reason,
    })
    toast.success(current.outcome === 'REFUNDED' ? 'Remboursement enregistré.' : 'Remboursement abandonné.')
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Action impossible.')
  }
}

const errorText = computed(() => {
  const e = error.value
  return loadErrorText(e)
})
</script>

<template>
  <BasicPage
    title="Remboursements"
    description="Argent à rendre, par exemple un Pass payé deux fois. Tallyno ne tient pas de fonds : le remboursement se fait à la main par Mobile Money, puis on l'enregistre ici."
    sticky
  >
    <template #actions>
      <UiButton variant="outline" :disabled="exporting" @click="exportCsv">
        <DownloadIcon />{{ exporting ? 'Export en cours...' : 'Exporter (CSV)' }}
      </UiButton>
    </template>

    <UiTabs v-model="status">
      <UiTabsList>
        <UiTabsTrigger v-for="s in STATUSES" :key="s" :value="s">
          {{ TAB_LABELS[s] }}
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
              <UiTableHead>Motif</UiTableHead>
              <UiTableHead class="text-right">
                Montant
              </UiTableHead>
              <UiTableHead>Référence du paiement</UiTableHead>
              <UiTableHead>{{ status === 'OPEN' ? '' : 'Traité' }}</UiTableHead>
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
              <UiTableCell colspan="7" class="text-center text-destructive">
                {{ errorText }}
              </UiTableCell>
            </UiTableRow>
            <UiTableRow v-else-if="!data?.items.length">
              <UiTableCell colspan="7" class="text-center text-muted-foreground">
                {{ status === 'OPEN' ? 'Aucun remboursement en attente.' : 'Rien ici.' }}
              </UiTableCell>
            </UiTableRow>
            <UiTableRow v-for="r in data?.items" :key="r.id">
              <UiTableCell class="whitespace-nowrap text-muted-foreground">
                {{ formatDateTime(r.created_at) }}
              </UiTableCell>
              <UiTableCell class="whitespace-nowrap">
                <RouterLink :to="`/users/${r.user_id}`" class="font-medium hover:underline">
                  {{ r.user_name ?? 'Sans nom' }}
                </RouterLink>
                <div class="font-mono text-xs text-muted-foreground">
                  {{ r.user_phone_masked ?? 'Anonymisé' }}
                </div>
              </UiTableCell>
              <UiTableCell>{{ REASON_LABELS[r.reason] }}</UiTableCell>
              <UiTableCell class="text-right tabular-nums whitespace-nowrap">
                {{ formatAmount(r.amount, r.currency) }}
              </UiTableCell>
              <UiTableCell class="font-mono text-xs">
                {{ r.provider_ref ?? 'Aucune' }}
              </UiTableCell>
              <UiTableCell class="text-sm">
                <template v-if="r.status !== 'OPEN'">
                  <UiBadge :variant="r.status === 'REFUNDED' ? 'default' : 'secondary'">
                    {{ r.status === 'REFUNDED' ? 'Remboursé' : 'Abandonné' }}
                  </UiBadge>
                  <div class="text-xs text-muted-foreground">
                    {{ r.resolved_at ? formatDateTime(r.resolved_at) : '' }}<template v-if="r.resolved_by">
                      par {{ r.resolved_by.name ?? 'un administrateur' }}
                    </template>
                  </div>
                  <div v-if="r.resolution_ref" class="font-mono text-xs">
                    {{ r.resolution_ref }}
                  </div>
                </template>
              </UiTableCell>
              <UiTableCell class="text-right whitespace-nowrap">
                <template v-if="r.status === 'OPEN' && auth.can('payments.write')">
                  <UiButton size="sm" @click="target = { refund: r, outcome: 'REFUNDED' }">
                    Marquer remboursé
                  </UiButton>
                  <UiButton size="sm" variant="outline" class="ml-2" @click="target = { refund: r, outcome: 'WAIVED' }">
                    Abandonner
                  </UiButton>
                </template>
              </UiTableCell>
            </UiTableRow>
          </UiTableBody>
        </UiTable>
      </UiCardContent>
      <UiCardFooter v-if="data?.pagination && data.pagination.total_pages > 1">
        <SimplePagination v-model:page="page" class="w-full" :pagination="data.pagination" :busy="isFetching" noun="remboursement" />
      </UiCardFooter>
    </UiCard>

    <ResolveRefundDialog
      v-model:open="dialogOpen"
      :refund="target?.refund ?? null"
      :outcome="target?.outcome ?? 'REFUNDED'"
      :loading="isPending"
      @confirm="resolve"
    />
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: payments.read
</route>
