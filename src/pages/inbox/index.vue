<script setup lang="ts">
import type { InboxCategory, InboxCategoryKey, InboxItem } from '@/services/api/inbox.api'

import { BasicPage } from '@/components/global-layout'
import { ApiError } from '@/services/api-client'
import { useInboxQuery } from '@/services/api/inbox.api'
import { formatDateTime } from '@/utils/format'

interface CategoryView {
  title: string
  empty: string
  to: string
  linkLabel: string
}

const VIEWS: Record<InboxCategoryKey, CategoryView> = {
  pending_payments: {
    title: 'Paiements en attente',
    empty: 'Aucun paiement à confirmer.',
    to: '/payments',
    linkLabel: 'Ouvrir la file',
  },
  refunds_to_do: {
    title: 'Remboursements à faire',
    empty: 'Aucun remboursement à faire.',
    to: '/refunds',
    linkLabel: 'Voir les remboursements',
  },
  grace_period_subscriptions: {
    title: 'Abonnements en période de grâce',
    empty: 'Aucun abonnement en période de grâce.',
    to: '/users',
    linkLabel: 'Utilisateurs',
  },
  failed_sms_24h: {
    title: 'SMS en échec sur 24 h',
    empty: 'Aucun SMS en échec.',
    to: '/sms?status=FAILED',
    linkLabel: 'Voir les SMS en échec (tout l\'historique)',
  },
  failed_notifications_24h: {
    title: 'Notifications en échec sur 24 h',
    empty: 'Aucune notification en échec.',
    to: '/sms?tab=notifications&status=FAILED',
    linkLabel: 'Voir les envois en échec (tout l\'historique)',
  },
}

const { data, isLoading, error, refetch, isFetching } = useInboxQuery()

const categories = computed<InboxCategory[]>(() => data.value?.categories ?? [])

function itemDate(item: InboxItem) {
  const iso = item.grace_period_ends_at ?? item.created_at
  return iso ? formatDateTime(iso) : ''
}

function itemLink(key: InboxCategoryKey, item: InboxItem): string | null {
  if (key === 'grace_period_subscriptions' && item.user_id) {
    return `/users/${item.user_id}`
  }
  return null
}

const errorText = computed(() => {
  const e = error.value
  if (!e) {
    return null
  }
  return e instanceof ApiError && e.status === 404
    ? 'Le serveur ne propose pas encore la boîte (GET /admin/inbox).'
    : e instanceof ApiError ? e.message : 'Chargement impossible.'
})
</script>

<template>
  <BasicPage
    title="À traiter"
    description="Ce qui attend une décision. Le reste de l'administration est de l'observation."
    sticky
  >
    <template #actions>
      <UiButton variant="outline" :disabled="isFetching" @click="refetch()">
        Actualiser
      </UiButton>
    </template>

    <p v-if="isLoading" class="text-muted-foreground">
      Chargement...
    </p>
    <p v-else-if="errorText" class="text-destructive" role="alert">
      {{ errorText }}
    </p>

    <div v-else class="grid gap-4">
      <p class="text-sm text-muted-foreground">
        {{ data?.total ?? 0 }} élément(s) à regarder. Mis à jour à {{ data ? formatDateTime(data.generated_at) : '' }}.
      </p>
      <UiCard v-for="c in categories" :key="c.key">
        <UiCardHeader>
          <UiCardTitle class="flex items-center gap-2 text-base">
            {{ VIEWS[c.key]?.title ?? c.key }}
            <UiBadge :variant="c.count > 0 ? 'default' : 'secondary'">
              {{ c.count }}
            </UiBadge>
          </UiCardTitle>
          <div v-if="VIEWS[c.key]" class="col-start-2 row-span-2 row-start-1 self-start justify-self-end">
            <UiButton variant="link" as-child class="h-auto p-0">
              <RouterLink :to="VIEWS[c.key].to">
                {{ VIEWS[c.key].linkLabel }}
              </RouterLink>
            </UiButton>
          </div>
        </UiCardHeader>
        <UiCardContent>
          <p v-if="!c.items.length" class="text-sm text-muted-foreground">
            {{ VIEWS[c.key]?.empty ?? 'Rien à signaler.' }}
          </p>
          <ul v-else class="divide-y">
            <li v-for="item in c.items" :key="item.id" class="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <div class="min-w-0">
                <RouterLink v-if="itemLink(c.key, item)" :to="itemLink(c.key, item)!" class="font-medium hover:underline">
                  {{ item.label }}
                </RouterLink>
                <span v-else class="font-medium">{{ item.label }}</span>
                <div v-if="item.detail" class="text-muted-foreground break-words">
                  {{ item.detail }}
                </div>
              </div>
              <span class="text-xs text-muted-foreground whitespace-nowrap">{{ itemDate(item) }}</span>
            </li>
          </ul>
          <p v-if="c.count > c.items.length" class="mt-2 text-xs text-muted-foreground">
            {{ c.count - c.items.length }} autre(s) non affiché(s).
          </p>
        </UiCardContent>
      </UiCard>
    </div>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: inbox.read
</route>
