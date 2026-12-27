<script setup lang="ts">
import { toast } from 'vue-sonner'

import type { GroupExpense } from '@/services/api/groups.api'
import type { PaginationMeta } from '@/services/types/response.type'

import ReasonDialog from '@/components/reason-dialog.vue'
import SimplePagination from '@/components/simple-pagination.vue'
import { ApiError } from '@/services/api-client'
import { useExpensesSummaryQuery, useGroupExpensesRead } from '@/services/api/groups.api'
import { formatAmount, formatDate, formatDateTime } from '@/utils/format'

const props = defineProps<{ groupId: string }>()
const auth = useAuthStore()

/** The spending day and the entry differ (an expense dated afterwards). */
function enteredLater(e: GroupExpense): boolean {
  return formatDate(e.occurred_at) !== formatDate(e.created_at)
}

const STATUS_LABELS = { OPEN: 'Ouvertes', LOCKED: 'Verrouillées', CANCELLED: 'Annulées' } as const

const { data: summary, isLoading, error } = useExpensesSummaryQuery(() => props.groupId)
const { mutateAsync, isPending } = useGroupExpensesRead(() => props.groupId)

// Expense rows are personal data: they stay in memory only, behind a reason, and never in the query cache.
const reasonOpen = ref(false)
const reasonUsed = ref<string | null>(null)
const rows = ref<GroupExpense[] | null>(null)
const pagination = ref<PaginationMeta | undefined>()
const page = ref(1)

async function load(reason: string, targetPage = 1) {
  try {
    const result = await mutateAsync({ reason, page: targetPage })
    rows.value = result.items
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
  reasonUsed.value = null
})
</script>

<template>
  <div class="grid gap-4">
    <UiCard>
      <UiCardHeader>
        <UiCardTitle class="text-base">
          Dépenses du groupe
        </UiCardTitle>
        <UiCardDescription>Comptes et totaux par statut, sans le détail des lignes.</UiCardDescription>
      </UiCardHeader>
      <UiCardContent>
        <p v-if="isLoading" class="text-muted-foreground">
          Chargement...
        </p>
        <p v-else-if="error" class="text-destructive">
          Chargement impossible.
        </p>
        <dl v-else-if="summary" class="grid grid-cols-[auto_auto_1fr] gap-x-6 gap-y-1 text-sm">
          <template v-for="s in summary.by_status" :key="s.status">
            <dt>{{ STATUS_LABELS[s.status] }}</dt>
            <dd class="tabular-nums font-medium">
              {{ s.count }}
            </dd>
            <dd class="tabular-nums text-muted-foreground">
              {{ formatAmount(s.total_amount, summary.currency) }}
            </dd>
          </template>
          <dt>Corrections</dt>
          <dd class="tabular-nums font-medium">
            {{ summary.amendments_count }}
          </dd>
          <dd />
        </dl>
        <div v-if="summary?.other_currencies?.length" class="mt-4 rounded-md border border-amber-500/60 p-3 text-sm" role="note">
          <p class="font-medium">
            Dépenses dans une autre devise que {{ summary.currency }}
          </p>
          <p class="text-muted-foreground">
            Le groupe a changé de devise. Ces montants ne sont pas additionnés aux totaux ci-dessus.
          </p>
          <ul class="mt-2 grid gap-1">
            <li v-for="o in summary.other_currencies" :key="`${o.currency}-${o.status}`" class="flex justify-between gap-4">
              <span>{{ STATUS_LABELS[o.status] }}, {{ o.count }}</span>
              <span class="tabular-nums">{{ formatAmount(o.total_amount, o.currency) }}</span>
            </li>
          </ul>
        </div>
      </UiCardContent>
    </UiCard>

    <UiCard class="border-dashed border-amber-500/60">
      <UiCardHeader>
        <UiCardTitle class="text-base">
          Zone sensible
        </UiCardTitle>
        <UiCardDescription>Les lignes de dépenses nomment des personnes. L'accès demande un motif et est tracé.</UiCardDescription>
      </UiCardHeader>
      <UiCardContent class="grid gap-3">
        <p v-if="!auth.can('groups.sensitive')" class="text-sm text-muted-foreground">
          Votre rôle ne donne pas accès aux lignes de dépenses.
        </p>
        <div v-else-if="!rows">
          <UiButton variant="outline" @click="reasonOpen = true">
            Voir les dépenses (motif requis)
          </UiButton>
        </div>
        <template v-else>
          <div class="overflow-x-auto">
            <UiTable>
              <UiTableHeader>
                <UiTableRow>
                  <UiTableHead>Date</UiTableHead>
                  <UiTableHead>Dépense</UiTableHead>
                  <UiTableHead>Payeur</UiTableHead>
                  <UiTableHead class="text-right">
                    Montant
                  </UiTableHead>
                  <UiTableHead>Réglées</UiTableHead>
                  <UiTableHead>Statut</UiTableHead>
                </UiTableRow>
              </UiTableHeader>
              <UiTableBody>
                <UiTableRow v-if="!rows.length">
                  <UiTableCell colspan="6" class="text-center text-muted-foreground">
                    Aucune dépense.
                  </UiTableCell>
                </UiTableRow>
                <UiTableRow v-for="e in rows" :key="e.id">
                  <UiTableCell class="whitespace-nowrap text-muted-foreground">
                    <div>{{ formatDate(e.occurred_at) }}</div>
                    <div v-if="enteredLater(e)" class="text-xs">
                      Saisie le {{ formatDateTime(e.created_at) }}
                    </div>
                  </UiTableCell>
                  <UiTableCell>{{ e.description }}</UiTableCell>
                  <UiTableCell>
                    <div>{{ e.payer_label ?? '' }}</div>
                    <div v-if="e.created_by_label" class="text-xs text-muted-foreground">
                      Saisie par {{ e.created_by_label }}
                    </div>
                  </UiTableCell>
                  <UiTableCell class="text-right tabular-nums whitespace-nowrap">
                    {{ formatAmount(e.total_amount, e.currency) }}
                  </UiTableCell>
                  <UiTableCell class="tabular-nums">
                    {{ e.settled_count }} / {{ e.participants_count }}
                  </UiTableCell>
                  <UiTableCell>{{ STATUS_LABELS[e.status] }}</UiTableCell>
                </UiTableRow>
              </UiTableBody>
            </UiTable>
          </div>
          <SimplePagination v-model:page="page" :pagination="pagination" :busy="isPending" noun="dépense" />
        </template>
      </UiCardContent>
    </UiCard>

    <ReasonDialog
      v-model:open="reasonOpen"
      title="Afficher les dépenses du groupe ?"
      description="Ces lignes contiennent des noms et des montants. Votre motif est enregistré avec votre identité."
      confirm-text="Afficher"
      :loading="isPending"
      @confirm="load($event)"
    />
  </div>
</template>
