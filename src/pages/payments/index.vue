<script setup lang="ts">
import { DownloadIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'

import type { AdminPayment, PaymentStatus } from '@/services/api/payments.api'

import ConfirmDialog from '@/components/confirm-dialog.vue'
import { BasicPage } from '@/components/global-layout'
import { ApiError } from '@/services/api-client'
import { fetchPayments, usePaymentsQuery, useResolvePayment } from '@/services/api/payments.api'
import { isValidReason } from '@/utils/admin-reason'
import { exportFlag } from '@/utils/csv'
import { formatAmount, formatDateTime } from '@/utils/format'
import { loadErrorText } from '@/utils/load-error'

import { describePayment, describeSettleResult, paymentsCsv, paymentsListQuery, STATUS_LABELS } from './utils/labels'

const PAGE_SIZE = 20

const auth = useAuthStore()

const route = useRoute()
const router = useRouter()

const tab = ref<'pending' | 'failed' | 'all'>('pending')
const page = ref(1)
watch(tab, () => {
  page.value = 1
})

// Opened from « À traiter » on one payment: that payment alone, whatever its status now (it may have
// been settled meanwhile). The list comes back with one click.
const onlyId = computed(() => (typeof route.query.id === 'string' && route.query.id ? route.query.id : undefined))
function showAll() {
  void router.replace({ query: { ...route.query, id: undefined } })
}

const TAB_STATUS: Record<typeof tab.value, PaymentStatus | undefined> = { pending: 'PENDING', failed: 'FAILED', all: undefined }
const listQuery = computed(() => paymentsListQuery(TAB_STATUS[tab.value], onlyId.value))
const { data, isLoading, isFetching, error, refetch } = usePaymentsQuery(() => ({
  ...listQuery.value,
  page: page.value,
  page_size: PAGE_SIZE,
}))
const { mutateAsync: resolve, isPending: isResolving } = useResolvePayment()

const TAB_FILE: Record<typeof tab.value, string> = { pending: 'paiements-a-confirmer', failed: 'paiements-en-echec', all: 'paiements' }
const { exporting, run: runExport } = useCsvExport()
function exportCsv() {
  const current = listQuery.value
  // Newest first: a payment arriving during the export would push every row one page down. The
  // upper bound freezes the list at the click; rows that leave it (settled meanwhile) are reported.
  const to = new Date().toISOString()
  void runExport({
    name: TAB_FILE[tab.value],
    fetchPage: (p, pageSize) => fetchPayments({ ...current, to, page: p, page_size: pageSize, ...exportFlag(p) }),
    toRows: paymentsCsv,
    keyOf: payment => payment.id,
  })
}

const items = computed(() => data.value?.items ?? [])
const pagination = computed(() => data.value?.pagination)

// Confirming the last row of page N empties it: fall back to the last page that exists.
watch(pagination, (p) => {
  if (p && page.value > Math.max(p.total_pages, 1)) {
    page.value = Math.max(p.total_pages, 1)
  }
})

const target = ref<{ payment: AdminPayment, outcome: 'confirm' | 'fail' } | null>(null)
const reason = ref('')
// A failed or expired payment can still be confirmed (the user paid after all), with a reason for the audit log.
const isReopen = computed(() => target.value !== null && target.value.outcome === 'confirm' && target.value.payment.status !== 'PENDING')
const canSubmit = computed(() => !isReopen.value || isValidReason(reason.value))

function ask(payment: AdminPayment, outcome: 'confirm' | 'fail') {
  reason.value = ''
  target.value = { payment, outcome }
}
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
  return loadErrorText(e)
})

async function run() {
  const current = target.value
  if (!current) {
    return
  }
  try {
    const result = await resolve({
      id: current.payment.id,
      outcome: current.outcome,
      reason: isReopen.value ? reason.value : undefined,
    })
    for (const notice of describeSettleResult(result, current.outcome)) {
      // Warnings stay on screen long enough to be read: they mean money is owed or a credit is free.
      toast[notice.type](notice.message, { duration: notice.type === 'warning' ? 15000 : 4000 })
    }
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
    <template #actions>
      <UiButton variant="outline" :disabled="exporting" @click="exportCsv">
        <DownloadIcon />{{ exporting ? 'Export en cours...' : 'Exporter (CSV)' }}
      </UiButton>
    </template>

    <div v-if="onlyId" class="mb-4 flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
      <span>Un seul paiement affiché, celui ouvert depuis « À traiter ».</span>
      <UiButton variant="link" class="h-auto p-0" @click="showAll">
        Voir tous les paiements
      </UiButton>
    </div>

    <UiTabs v-if="!onlyId" v-model="tab" class="w-full">
      <UiTabsList>
        <UiTabsTrigger value="pending">
          À confirmer
        </UiTabsTrigger>
        <UiTabsTrigger value="failed">
          Échecs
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
                {{ onlyId ? 'Paiement introuvable.' : tab === 'pending' ? 'Aucun paiement à confirmer.' : 'Aucun paiement.' }}
              </UiTableCell>
            </UiTableRow>
            <UiTableRow v-for="p in items" :key="p.id">
              <UiTableCell class="text-muted-foreground whitespace-nowrap">
                {{ formatDateTime(p.created_at) }}
              </UiTableCell>
              <UiTableCell class="whitespace-nowrap">
                <RouterLink :to="`/users/${p.user_id}`" class="font-medium hover:underline">
                  {{ p.user_name ?? 'Sans nom' }}
                </RouterLink>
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
                <template v-if="!auth.can('payments.write')" />
                <template v-else-if="p.status === 'PENDING'">
                  <UiButton size="sm" @click="ask(p, 'confirm')">
                    Confirmer
                  </UiButton>
                  <UiButton size="sm" variant="outline" class="ml-2" @click="ask(p, 'fail')">
                    Échec
                  </UiButton>
                </template>
                <UiButton v-else-if="p.status === 'FAILED' || p.status === 'EXPIRED'" size="sm" variant="outline" @click="ask(p, 'confirm')">
                  Rouvrir et confirmer
                </UiButton>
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
      :disabled="!canSubmit"
      cancel-button-text="Annuler"
      :confirm-button-text="isReopen ? 'Rouvrir et confirmer' : target?.outcome === 'confirm' ? 'Confirmer le paiement' : 'Marquer en échec'"
      @confirm="run"
    >
      <template #title>
        {{ isReopen ? 'Rouvrir et confirmer ce paiement ?' : target?.outcome === 'confirm' ? 'Confirmer ce paiement ?' : 'Marquer ce paiement en échec ?' }}
      </template>
      <template #description>
        <p v-if="target">
          {{ formatAmount(target.payment.amount, target.payment.currency) }} de
          {{ target.payment.user_name ?? 'cet utilisateur' }} ({{ target.payment.user_phone_masked }}),
          référence {{ target.payment.provider_ref ?? 'aucune' }}.
          <template v-if="isReopen">
            Ce paiement est marqué « {{ STATUS_LABELS[target.payment.status].label.toLowerCase() }} ». Ne le rouvrez que si l'argent a bien été reçu : le Pass ou l'abonnement sera activé.
          </template>
          <template v-else>
            {{ target.outcome === 'confirm' ? 'Le Pass ou l\'abonnement sera activé. Action enregistrée dans le journal d\'audit.' : 'Rien ne sera activé. L\'utilisateur pourra réessayer.' }}
          </template>
        </p>
      </template>

      <div v-if="isReopen" class="grid gap-2">
        <UiLabel for="reopen-reason">
          Motif (obligatoire, enregistré dans le journal d'audit)
        </UiLabel>
        <UiInput id="reopen-reason" v-model="reason" placeholder="Ex. paiement MoMo reçu, vérifié avec le client" />
      </div>
    </ConfirmDialog>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: payments.read
</route>
