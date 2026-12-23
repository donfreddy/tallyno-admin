<script setup lang="ts">
import { useGroupCyclesQuery } from '@/services/api/groups.api'
import { formatAmount, formatDate } from '@/utils/format'

import { COLLECTION_LABELS, CYCLE_STATUS_LABELS } from '../utils/labels'

const props = defineProps<{ groupId: string, currency: string }>()
const { data, isLoading, error } = useGroupCyclesQuery(() => props.groupId)
</script>

<template>
  <p v-if="isLoading" class="text-muted-foreground">
    Chargement...
  </p>
  <p v-else-if="error" class="text-destructive">
    Chargement impossible.
  </p>
  <p v-else-if="!data?.length" class="text-muted-foreground">
    Ce groupe n'a aucun cycle de tontine.
  </p>
  <div v-else class="grid gap-3 md:grid-cols-2">
    <RouterLink v-for="c in data" :key="c.id" :to="`/groups/${groupId}/cycles/${c.id}`">
      <UiCard class="transition-colors hover:bg-muted/50">
        <UiCardHeader>
          <UiCardTitle class="flex items-center gap-2 text-base">
            Cycle {{ c.cycle_number }}
            <UiBadge :variant="CYCLE_STATUS_LABELS[c.status].variant">
              {{ CYCLE_STATUS_LABELS[c.status].label }}
            </UiBadge>
          </UiCardTitle>
          <UiCardDescription>
            <template v-if="c.contribution_mode === 'RECIPROCAL'">
              Au moins {{ formatAmount(c.cycle_amount, currency) }} par membre et par tour, chacun choisit sa cotisation, {{ COLLECTION_LABELS[c.collection_type] }}
            </template>
            <template v-else>
              {{ formatAmount(c.cycle_amount, currency) }} par membre et par tour, {{ COLLECTION_LABELS[c.collection_type] }}
            </template>
          </UiCardDescription>
        </UiCardHeader>
        <UiCardContent class="grid gap-1 text-sm">
          <div>Début le {{ formatDate(c.start_date) }}<span v-if="c.ended_at">, fin le {{ formatDate(c.ended_at) }}</span></div>
          <div class="tabular-nums">
            {{ c.rounds_settled + c.rounds_settled_with_default + (c.rounds_held_before_tallyno ?? 0) }} tours clos sur {{ c.rounds_total }}
            <span v-if="c.rounds_settled_with_default" class="text-destructive">({{ c.rounds_settled_with_default }} avec impayés)</span>
            <span v-if="c.rounds_held_before_tallyno" class="text-muted-foreground">(dont {{ c.rounds_held_before_tallyno }} tenus avant Tallyno)</span>
          </div>
          <div v-if="c.resumed_at_meeting" class="text-muted-foreground">
            Repris du cahier au tour {{ c.resumed_at_meeting }}
          </div>
          <div v-if="c.secured_order" class="text-muted-foreground">
            Tirage sécurisé
          </div>
        </UiCardContent>
      </UiCard>
    </RouterLink>
  </div>
</template>
