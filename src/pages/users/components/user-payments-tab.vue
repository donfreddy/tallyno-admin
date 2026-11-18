<script setup lang="ts">
import { describePayment, STATUS_LABELS } from '@/pages/payments/utils/labels'
import { usePaymentsQuery } from '@/services/api/payments.api'
import { formatAmount, formatDateTime } from '@/utils/format'

const props = defineProps<{ userId: string }>()

const page = ref(1)
const { data, isLoading, error, isFetching } = usePaymentsQuery(() => ({
  user_id: props.userId,
  page: page.value,
  page_size: 10,
}))
const pagination = computed(() => data.value?.pagination)
</script>

<template>
  <UiCard>
    <UiCardContent class="px-0 overflow-x-auto">
      <UiTable>
        <UiTableHeader>
          <UiTableRow>
            <UiTableHead>Date</UiTableHead>
            <UiTableHead>Achat</UiTableHead>
            <UiTableHead class="text-right">
              Montant
            </UiTableHead>
            <UiTableHead>Statut</UiTableHead>
          </UiTableRow>
        </UiTableHeader>
        <UiTableBody>
          <UiTableRow v-if="isLoading">
            <UiTableCell colspan="4" class="text-center text-muted-foreground">
              Chargement...
            </UiTableCell>
          </UiTableRow>
          <UiTableRow v-else-if="error">
            <UiTableCell colspan="4" class="text-center text-destructive">
              Chargement impossible.
            </UiTableCell>
          </UiTableRow>
          <UiTableRow v-else-if="!data?.items.length">
            <UiTableCell colspan="4" class="text-center text-muted-foreground">
              Aucun paiement.
            </UiTableCell>
          </UiTableRow>
          <UiTableRow v-for="p in data?.items" :key="p.id">
            <UiTableCell class="whitespace-nowrap text-muted-foreground">
              {{ formatDateTime(p.created_at) }}
            </UiTableCell>
            <UiTableCell>
              {{ describePayment(p) }}
              <span v-if="p.voucher_code" class="text-xs text-muted-foreground">, code {{ p.voucher_code }}</span>
            </UiTableCell>
            <UiTableCell class="text-right tabular-nums whitespace-nowrap">
              {{ formatAmount(p.amount, p.currency) }}
            </UiTableCell>
            <UiTableCell>
              <UiBadge :variant="STATUS_LABELS[p.status].variant">
                {{ STATUS_LABELS[p.status].label }}
              </UiBadge>
            </UiTableCell>
          </UiTableRow>
        </UiTableBody>
      </UiTable>
    </UiCardContent>
    <UiCardFooter v-if="pagination && pagination.total_pages > 1" class="flex items-center justify-between">
      <span class="text-sm text-muted-foreground">Page {{ pagination.current_page }} sur {{ pagination.total_pages }}</span>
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
</template>
