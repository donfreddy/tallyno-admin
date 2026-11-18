<script setup lang="ts">
import { ArrowLeftIcon } from '@lucide/vue'

import { BasicPage } from '@/components/global-layout'
import { ApiError } from '@/services/api-client'
import { useUserQuery } from '@/services/api/users.api'
import { formatDate } from '@/utils/format'

import RevealPhoneDialog from './components/reveal-phone-dialog.vue'
import UserGroupsTab from './components/user-groups-tab.vue'
import UserJournalTab from './components/user-journal-tab.vue'
import UserPaymentsTab from './components/user-payments-tab.vue'
import UserSessionsTab from './components/user-sessions-tab.vue'
import { displayName } from './utils/labels'

const TABS = ['overview', 'groups', 'devices', 'payments', 'journal'] as const

const route = useRoute('/users/[id]')
const userId = computed(() => route.params.id)
const tab = useUrlState<(typeof TABS)[number]>('tab', 'overview', TABS)

const { data: user, isLoading, error } = useUserQuery(userId)

// The full number lives only in this component: it disappears when the page is left.
const revealedPhone = ref<string | null>(null)
const revealOpen = ref(false)
watch(userId, () => {
  revealedPhone.value = null
})

const errorText = computed(() => {
  const e = error.value
  if (!e) {
    return null
  }
  return e instanceof ApiError && e.status === 404 ? 'Utilisateur introuvable.' : e instanceof ApiError ? e.message : 'Chargement impossible.'
})
</script>

<template>
  <BasicPage
    :title="user ? displayName(user) : 'Utilisateur'"
    :description="user ? `Inscrit le ${formatDate(user.created_at)}${user.country_code ? `, ${user.country_code}` : ''}` : ''"
    sticky
  >
    <template #actions>
      <UiButton variant="outline" as-child>
        <RouterLink to="/users">
          <ArrowLeftIcon />Utilisateurs
        </RouterLink>
      </UiButton>
      <UiButton v-if="user && !user.deleted_at && !revealedPhone" @click="revealOpen = true">
        Voir le numéro complet
      </UiButton>
    </template>

    <p v-if="isLoading" class="text-muted-foreground">
      Chargement...
    </p>
    <p v-else-if="errorText" class="text-destructive" role="alert">
      {{ errorText }}
    </p>

    <template v-else-if="user">
      <div class="flex flex-wrap items-center gap-3 mb-4 text-sm">
        <UiBadge v-if="user.deleted_at" variant="destructive">
          Compte supprimé
        </UiBadge>
        <UiBadge v-else :variant="user.subscription?.plan === 'PRO' ? 'default' : 'secondary'">
          {{ user.subscription?.plan ?? 'FREE' }}
        </UiBadge>
        <span class="font-mono">{{ revealedPhone ?? user.phone_masked ?? 'Numéro anonymisé' }}</span>
        <span v-if="user.referred_by" class="text-muted-foreground">Parrainé par {{ user.referred_by.name ?? 'un utilisateur' }}</span>
      </div>

      <UiTabs v-model="tab">
        <UiTabsList class="mb-4">
          <UiTabsTrigger value="overview">
            Vue d'ensemble
          </UiTabsTrigger>
          <UiTabsTrigger value="groups">
            Groupes ({{ user.counters.groups_count }})
          </UiTabsTrigger>
          <UiTabsTrigger value="devices">
            Appareils ({{ user.counters.active_sessions }})
          </UiTabsTrigger>
          <UiTabsTrigger value="payments">
            Paiements
          </UiTabsTrigger>
          <UiTabsTrigger value="journal">
            Journal
          </UiTabsTrigger>
        </UiTabsList>

        <UiTabsContent value="overview">
          <div class="grid gap-4 md:grid-cols-2">
            <UiCard>
              <UiCardHeader>
                <UiCardTitle class="text-base">
                  Numéros
                </UiCardTitle>
              </UiCardHeader>
              <UiCardContent class="grid gap-2 text-sm">
                <p v-if="!user.phones.length" class="text-muted-foreground">
                  Aucun numéro.
                </p>
                <div v-for="(p, i) in user.phones" :key="i" class="flex items-center justify-between gap-2">
                  <span class="font-mono">{{ p.number_masked ?? 'Anonymisé' }}</span>
                  <span class="flex gap-1">
                    <UiBadge v-if="p.is_primary">Principal</UiBadge>
                    <UiBadge v-if="p.is_default_payment" variant="secondary">Paiement</UiBadge>
                    <UiBadge v-if="p.is_mobile_money" variant="outline">{{ p.provider ?? 'Mobile Money' }}</UiBadge>
                  </span>
                </div>
              </UiCardContent>
            </UiCard>
            <UiCard>
              <UiCardHeader>
                <UiCardTitle class="text-base">
                  Compte
                </UiCardTitle>
              </UiCardHeader>
              <UiCardContent>
                <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt class="text-muted-foreground">
                    Abonnement
                  </dt>
                  <dd>
                    {{ user.subscription ? `${user.subscription.plan}, ${user.subscription.status}` : 'Aucun' }}
                    <span v-if="user.subscription?.expires_at" class="text-muted-foreground">jusqu'au {{ formatDate(user.subscription.expires_at) }}</span>
                  </dd>
                  <dt class="text-muted-foreground">
                    Tontines organisées
                  </dt>
                  <dd class="tabular-nums">
                    {{ user.counters.organized_tontines }}
                  </dd>
                  <dt class="text-muted-foreground">
                    Langue
                  </dt>
                  <dd>{{ user.preferred_language === 'FR' ? 'Français' : 'Anglais' }}</dd>
                  <dt class="text-muted-foreground">
                    Code de parrainage
                  </dt>
                  <dd class="font-mono">
                    {{ user.referral_code ?? 'Aucun' }}
                  </dd>
                </dl>
              </UiCardContent>
            </UiCard>
          </div>
        </UiTabsContent>

        <UiTabsContent value="groups">
          <UserGroupsTab :user-id="user.id" />
        </UiTabsContent>
        <UiTabsContent value="devices">
          <UserSessionsTab :user-id="user.id" />
        </UiTabsContent>
        <UiTabsContent value="payments">
          <UserPaymentsTab :user-id="user.id" />
        </UiTabsContent>
        <UiTabsContent value="journal">
          <UserJournalTab :user-id="user.id" />
        </UiTabsContent>
      </UiTabs>

      <RevealPhoneDialog v-model:open="revealOpen" :user-id="user.id" @revealed="revealedPhone = $event" />
    </template>
  </BasicPage>
</template>
