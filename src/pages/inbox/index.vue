<script setup lang="ts">
import type { InboxCategory, InboxCategoryKey, InboxItem } from '@/services/api/inbox.api'

import { BasicPage } from '@/components/global-layout'
import { useInboxQuery } from '@/services/api/inbox.api'
import { count, formatDate, formatDateTime } from '@/utils/format'
import { loadErrorText } from '@/utils/load-error'

import { inboxItemLink, inboxItemTitle } from './utils/links'

interface CategoryView {
  title: string
  empty: string
  /** The full list, when one exists. */
  to?: string
}

const VIEWS: Record<InboxCategoryKey, CategoryView> = {
  pending_payments: {
    title: 'Paiements en attente',
    empty: 'Aucun paiement à confirmer.',
    to: '/payments',
  },
  refunds_to_do: {
    title: 'Remboursements à faire',
    empty: 'Aucun remboursement à faire.',
    to: '/refunds',
  },
  grace_period_subscriptions: {
    title: 'Abonnements en période de grâce',
    empty: 'Aucun abonnement en période de grâce.',
    to: '/users',
  },
  failed_sms_24h: {
    title: 'SMS en échec sur 24 h',
    empty: 'Aucun SMS en échec.',
    to: '/sms?status=FAILED',
  },
  failed_notifications_24h: {
    title: 'Notifications en échec sur 24 h',
    empty: 'Aucune notification en échec.',
    to: '/sms?tab=notifications&status=FAILED',
  },
  // No page lists them all: the card shows the five oldest and says how many more.
  late_tontines: {
    title: 'Tontines à surveiller',
    empty: 'Aucun tour en retard de plus de 7 jours.',
  },
  absent_bureaus: {
    title: 'Bureaux absents',
    empty: 'Aucun bureau absent de l\'appli depuis 14 jours.',
  },
}

const { data, isLoading, error, refetch, isFetching } = useInboxQuery()

const categories = computed<InboxCategory[]>(() => data.value?.categories ?? [])

function itemDate(item: InboxItem) {
  if (item.due_date) {
    return `Échéance du ${formatDate(item.due_date)}`
  }
  if (item.last_seen_day) {
    return `Vu le ${formatDate(item.last_seen_day)}`
  }
  const iso = item.grace_period_ends_at ?? item.created_at
  return iso ? formatDateTime(iso) : ''
}

const errorText = computed(() => {
  const e = error.value
  if (!e) {
    return null
  }
  return loadErrorText(e)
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
        {{ count(data?.total ?? 0, 'élément') }} à regarder. Mis à jour à {{ data ? formatDateTime(data.generated_at) : '' }}.
      </p>
      <UiCard v-for="c in categories" :key="c.key">
        <UiCardHeader>
          <UiCardTitle class="flex min-w-0 flex-wrap items-center gap-2 text-base">
            {{ VIEWS[c.key]?.title ?? c.key }}
            <UiBadge :variant="c.count > 0 ? 'default' : 'secondary'">
              {{ c.count }}
            </UiBadge>
          </UiCardTitle>
          <div v-if="VIEWS[c.key]?.to" class="col-start-2 row-span-2 row-start-1 self-start justify-self-end">
            <UiButton variant="link" as-child class="h-auto p-0">
              <RouterLink :to="VIEWS[c.key].to!" :aria-label="`Tout voir : ${VIEWS[c.key].title}`">
                Tout voir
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
                <RouterLink :to="inboxItemLink(c.key, item)" class="font-medium hover:underline">
                  {{ inboxItemTitle(c.key, item) }}
                </RouterLink>
                <div v-if="item.detail" class="text-muted-foreground break-words">
                  {{ item.detail }}
                </div>
              </div>
              <span class="text-xs text-muted-foreground whitespace-nowrap">{{ itemDate(item) }}</span>
            </li>
          </ul>
          <p v-if="c.count > c.items.length" class="mt-2 text-xs text-muted-foreground">
            {{ c.count - c.items.length >= 2 ? `${c.count - c.items.length} autres non affichés.` : '1 autre non affiché.' }}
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
