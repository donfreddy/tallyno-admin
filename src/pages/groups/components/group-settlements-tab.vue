<script setup lang="ts">
import { toast } from 'vue-sonner'

import type { GroupSettlement, SettlementTotals } from '@/services/api/groups.api'
import type { PaginationMeta } from '@/services/types/response.type'

import ReasonDialog from '@/components/reason-dialog.vue'
import SimplePagination from '@/components/simple-pagination.vue'
import { ApiError } from '@/services/api-client'
import { useGroupSettlementsRead } from '@/services/api/groups.api'
import { formatAmount, formatDateTime } from '@/utils/format'

import { SETTLEMENT_METHOD_LABELS, SETTLEMENT_STATUS_LABELS, SETTLEMENT_TARGET_LABELS, settlementParties } from '../utils/labels'

const props = defineProps<{ groupId: string, currency: string }>()
const auth = useAuthStore()

const { mutateAsync, isPending } = useGroupSettlementsRead(() => props.groupId)

// Who paid whom is personal data: in memory only, behind a reason, never in the query cache.
const reasonOpen = ref(false)
const reasonUsed = ref<string | null>(null)
const rows = ref<GroupSettlement[] | null>(null)
const totals = ref<SettlementTotals | null>(null)
const pagination = ref<PaginationMeta | undefined>()
const page = ref(1)

async function load(reason: string, targetPage = 1) {
  try {
    const result = await mutateAsync({ reason, page: targetPage })
    rows.value = result.items
    totals.value = result.totals
    pagination.value = result.pagination
    reasonUsed.value = reason
    page.value = targetPage
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Affichage impossible.')
  }
}

watch(page, (value, previous) => {
  if (reasonUsed.value && value !== previous) {
    void load(reasonUsed.value, value)
  }
})
watch(() => props.groupId, () => {
  rows.value = null
  totals.value = null
  reasonUsed.value = null
})
</script>

<template>
  <div class="grid gap-4">
    <UiCard class="border-dashed border-amber-500/60">
      <UiCardHeader>
        <UiCardTitle class="text-base">
          Règlements entre membres
        </UiCardTitle>
        <UiCardDescription>
          Les paiements qu'un membre déclare à un autre, et s'ils sont confirmés. Utile quand quelqu'un dit avoir payé et n'est pas confirmé. L'accès demande un motif et est tracé.
        </UiCardDescription>
      </UiCardHeader>
      <UiCardContent class="grid gap-3">
        <p v-if="!auth.can('groups.sensitive')" class="text-sm text-muted-foreground">
          Votre rôle ne donne pas accès aux règlements.
        </p>
        <div v-else-if="!rows">
          <UiButton variant="outline" @click="reasonOpen = true">
            Voir les règlements (motif requis)
          </UiButton>
        </div>
        <template v-else>
          <dl v-if="totals" class="grid grid-cols-[auto_auto_1fr] gap-x-6 gap-y-1 text-sm">
            <dt>À confirmer</dt>
            <dd class="tabular-nums font-medium">
              {{ totals.pending_count }}
            </dd>
            <dd class="tabular-nums text-muted-foreground">
              {{ formatAmount(totals.pending_amount, currency) }}
            </dd>
            <dt>Confirmés</dt>
            <dd class="tabular-nums font-medium">
              {{ totals.confirmed_count }}
            </dd>
            <dd />
            <dt>Annulés</dt>
            <dd class="tabular-nums font-medium">
              {{ totals.cancelled_count }}
            </dd>
            <dd />
          </dl>
          <div class="overflow-x-auto">
            <UiTable>
              <UiTableHeader>
                <UiTableRow>
                  <UiTableHead>Date</UiTableHead>
                  <UiTableHead>Qui à qui</UiTableHead>
                  <UiTableHead>Pour</UiTableHead>
                  <UiTableHead>Moyen</UiTableHead>
                  <UiTableHead class="text-right">
                    Montant
                  </UiTableHead>
                  <UiTableHead>Statut</UiTableHead>
                </UiTableRow>
              </UiTableHeader>
              <UiTableBody>
                <UiTableRow v-if="!rows.length">
                  <UiTableCell colspan="6" class="text-center text-muted-foreground">
                    Aucun règlement.
                  </UiTableCell>
                </UiTableRow>
                <UiTableRow v-for="s in rows" :key="s.id">
                  <UiTableCell class="whitespace-nowrap text-muted-foreground">
                    {{ formatDateTime(s.settled_at) }}
                  </UiTableCell>
                  <UiTableCell>{{ settlementParties(s) }}</UiTableCell>
                  <UiTableCell>{{ SETTLEMENT_TARGET_LABELS[s.target_type] ?? s.target_type }}</UiTableCell>
                  <UiTableCell>{{ SETTLEMENT_METHOD_LABELS[s.method] ?? s.method }}</UiTableCell>
                  <UiTableCell class="text-right tabular-nums whitespace-nowrap">
                    {{ formatAmount(s.amount, currency) }}
                    <span v-if="s.transfer_fee" class="block text-xs text-muted-foreground">
                      + {{ formatAmount(s.transfer_fee, currency) }} de frais
                    </span>
                  </UiTableCell>
                  <UiTableCell>
                    <UiBadge :variant="SETTLEMENT_STATUS_LABELS[s.status]?.variant ?? 'outline'">
                      {{ SETTLEMENT_STATUS_LABELS[s.status]?.label ?? s.status }}
                    </UiBadge>
                  </UiTableCell>
                </UiTableRow>
              </UiTableBody>
            </UiTable>
          </div>
          <SimplePagination v-model:page="page" :pagination="pagination" :busy="isPending" noun="règlement(s)" />
        </template>
      </UiCardContent>
    </UiCard>

    <ReasonDialog
      v-model:open="reasonOpen"
      title="Afficher les règlements du groupe ?"
      description="Ces lignes disent qui a payé qui, et combien. Votre motif est enregistré avec votre identité."
      confirm-text="Afficher"
      :loading="isPending"
      @confirm="load($event)"
    />
  </div>
</template>
