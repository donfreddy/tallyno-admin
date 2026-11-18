<script setup lang="ts">
import type { PeriodDays } from '@/services/api/stats.api'

import { BasicPage } from '@/components/global-layout'
import SimplePagination from '@/components/simple-pagination.vue'
import { ApiError } from '@/services/api-client'
import { useReferralActivationsQuery, useReferralStatsQuery } from '@/services/api/referral.api'
import { formatAmount, formatDateTime } from '@/utils/format'

const period = useUrlState<'7' | '30' | '90'>('period', '30', ['7', '30', '90'])
const page = ref(1)

const stats = useReferralStatsQuery(() => Number(period.value) as PeriodDays)
const activations = useReferralActivationsQuery(() => ({ page: page.value, page_size: 20 }))

function select(event: Event) {
  return (event.target as HTMLSelectElement).value as '7' | '30' | '90'
}
function messageOf(e: unknown) {
  return e instanceof ApiError && e.status === 404 ? 'Le serveur ne propose pas encore le parrainage.' : e instanceof ApiError ? e.message : 'Chargement impossible.'
}
</script>

<template>
  <BasicPage
    title="Parrainage"
    description="Inscriptions parrainées, activations et crédits accordés."
    sticky
  >
    <template #actions>
      <UiNativeSelect aria-label="Période" :model-value="period" @change="period = select($event)">
        <UiNativeSelectOption v-for="p in ['7', '30', '90']" :key="p" :value="p">
          {{ p }} jours
        </UiNativeSelectOption>
      </UiNativeSelect>
    </template>

    <div class="grid gap-4">
      <p v-if="stats.error.value" class="text-sm text-destructive" role="alert">
        {{ messageOf(stats.error.value) }}
      </p>
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <UiCard>
          <UiCardContent class="grid gap-1">
            <div class="text-sm text-muted-foreground">
              Inscriptions parrainées
            </div>
            <UiSkeleton v-if="stats.isLoading.value" class="h-8 w-16" />
            <div v-else class="text-3xl font-semibold tabular-nums">
              {{ stats.data.value?.referred_signups ?? '-' }}
            </div>
          </UiCardContent>
        </UiCard>
        <UiCard>
          <UiCardContent class="grid gap-1">
            <div class="text-sm text-muted-foreground">
              Activations
            </div>
            <UiSkeleton v-if="stats.isLoading.value" class="h-8 w-16" />
            <div v-else class="text-3xl font-semibold tabular-nums">
              {{ stats.data.value?.activations ?? '-' }}
            </div>
            <div class="text-xs text-muted-foreground">
              Un filleul qui a amené de vraies personnes dans un groupe
            </div>
          </UiCardContent>
        </UiCard>
        <UiCard>
          <UiCardContent class="grid gap-1">
            <div class="text-sm text-muted-foreground">
              Crédits accordés
            </div>
            <UiSkeleton v-if="stats.isLoading.value" class="h-8 w-24" />
            <div v-else class="text-3xl font-semibold tabular-nums">
              {{ stats.data.value ? formatAmount(stats.data.value.credits.granted_amount, stats.data.value.credits.currency) : '-' }}
            </div>
          </UiCardContent>
        </UiCard>
        <UiCard>
          <UiCardContent class="grid gap-1">
            <div class="text-sm text-muted-foreground">
              Crédits utilisés
            </div>
            <UiSkeleton v-if="stats.isLoading.value" class="h-8 w-24" />
            <div v-else class="text-3xl font-semibold tabular-nums">
              {{ stats.data.value ? formatAmount(stats.data.value.credits.consumed_amount, stats.data.value.credits.currency) : '-' }}
            </div>
          </UiCardContent>
        </UiCard>
      </div>

      <UiCard>
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Activations récentes
          </UiCardTitle>
        </UiCardHeader>
        <UiCardContent class="grid gap-4">
          <div class="overflow-x-auto">
            <UiTable>
              <UiTableHeader>
                <UiTableRow>
                  <UiTableHead>Activé le</UiTableHead>
                  <UiTableHead>Filleul</UiTableHead>
                  <UiTableHead>Parrain</UiTableHead>
                  <UiTableHead>Groupe</UiTableHead>
                  <UiTableHead>Crédits accordés</UiTableHead>
                </UiTableRow>
              </UiTableHeader>
              <UiTableBody>
                <UiTableRow v-if="activations.isLoading.value">
                  <UiTableCell colspan="5" class="text-center text-muted-foreground">
                    Chargement...
                  </UiTableCell>
                </UiTableRow>
                <UiTableRow v-else-if="activations.error.value">
                  <UiTableCell colspan="5" class="text-center text-destructive">
                    {{ messageOf(activations.error.value) }}
                  </UiTableCell>
                </UiTableRow>
                <UiTableRow v-else-if="!activations.data.value?.items.length">
                  <UiTableCell colspan="5" class="text-center text-muted-foreground">
                    Aucune activation.
                  </UiTableCell>
                </UiTableRow>
                <UiTableRow v-for="a in activations.data.value?.items" :key="a.id">
                  <UiTableCell class="whitespace-nowrap text-muted-foreground">
                    {{ formatDateTime(a.activated_at) }}
                  </UiTableCell>
                  <UiTableCell>
                    <RouterLink v-if="a.referee" :to="`/users/${a.referee.id}`" class="hover:underline">
                      {{ a.referee.name ?? 'Sans nom' }}
                    </RouterLink>
                    <template v-else>
                      Compte supprimé
                    </template>
                  </UiTableCell>
                  <UiTableCell>
                    <RouterLink v-if="a.referrer" :to="`/users/${a.referrer.id}`" class="hover:underline">
                      {{ a.referrer.name ?? 'Sans nom' }}
                    </RouterLink>
                    <template v-else>
                      Compte supprimé
                    </template>
                  </UiTableCell>
                  <UiTableCell>
                    <RouterLink :to="`/groups/${a.group_id}`" class="hover:underline">
                      Voir le groupe
                    </RouterLink>
                  </UiTableCell>
                  <UiTableCell class="whitespace-nowrap">
                    {{ a.credits_granted_at ? formatDateTime(a.credits_granted_at) : 'Pas encore' }}
                  </UiTableCell>
                </UiTableRow>
              </UiTableBody>
            </UiTable>
          </div>
          <SimplePagination v-model:page="page" :pagination="activations.data.value?.pagination" :busy="activations.isFetching.value" noun="activation(s)" />
        </UiCardContent>
      </UiCard>
    </div>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: referral.read
</route>
