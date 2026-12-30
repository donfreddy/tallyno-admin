<script setup lang="ts">
import { ArrowLeftIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'

import { BasicPage } from '@/components/global-layout'
import ReasonDialog from '@/components/reason-dialog.vue'
import { ApiError } from '@/services/api-client'
import { useDeleteGroup, useGroupQuery, useRestoreGroup, useSetFounder } from '@/services/api/groups.api'
import { formatDate, formatDateTime } from '@/utils/format'

import GroupBureauTab from '../components/group-bureau-tab.vue'
import GroupCyclesTab from '../components/group-cycles-tab.vue'
import GroupExpensesTab from '../components/group-expenses-tab.vue'
import GroupJournalTab from '../components/group-journal-tab.vue'
import GroupMembersTab from '../components/group-members-tab.vue'
import GroupSettlementsTab from '../components/group-settlements-tab.vue'
import { deleteGroupErrorText, GROUP_TYPE_LABELS } from '../utils/labels'
import { passRows } from '../utils/pass'

const route = useRoute('/groups/[id]/')
const groupId = computed(() => route.params.id)

const TABS = ['overview', 'members', 'expenses', 'settlements', 'cycles', 'journal', 'bureau'] as const
const tab = useUrlState<(typeof TABS)[number]>('tab', 'overview', TABS)

const auth = useAuthStore()
const { data: group, isLoading, error } = useGroupQuery(groupId)
const { mutateAsync: setFounder, isPending } = useSetFounder(groupId)

const { mutateAsync: restoreGroup, isPending: restoring } = useRestoreGroup(groupId)
const restoreOpen = ref(false)

async function confirmRestore(reason: string) {
  try {
    await restoreGroup({ reason: reason.trim() })
    toast.success('Groupe restauré : ses membres le retrouvent.')
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Restauration impossible.')
  }
}

const { mutateAsync: deleteGroup, isPending: deleting } = useDeleteGroup(groupId)
const deleteOpen = ref(false)

async function confirmDelete(reason: string) {
  try {
    await deleteGroup({ reason: reason.trim() })
    toast.success('Groupe supprimé : il disparaît pour ses membres.')
  }
  catch (e) {
    toast.error(deleteGroupErrorText(e))
  }
}

const founderOpen = ref(false)
const nextFounder = computed(() => !group.value?.is_founder)

async function confirmFounder(reason: string) {
  try {
    await setFounder({ isFounder: nextFounder.value, reason: reason.trim() || undefined })
    toast.success('Statut fondateur mis à jour.')
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Mise à jour impossible.')
  }
}

const errorText = computed(() => {
  const e = error.value
  if (!e) {
    return null
  }
  return e instanceof ApiError && e.status === 404 ? 'Groupe introuvable.' : e instanceof ApiError ? e.message : 'Chargement impossible.'
})
</script>

<template>
  <BasicPage
    :title="group?.name ?? 'Groupe'"
    :description="group ? `${GROUP_TYPE_LABELS[group.type]}, créé le ${formatDate(group.created_at)}` : ''"
    sticky
  >
    <template #actions>
      <UiButton variant="outline" as-child>
        <RouterLink to="/groups">
          <ArrowLeftIcon />Groupes
        </RouterLink>
      </UiButton>
      <UiButton v-if="group?.deleted_at && auth.can('groups.write')" variant="outline" @click="restoreOpen = true">
        Restaurer le groupe
      </UiButton>
      <UiButton v-if="group && !group.deleted_at && auth.can('groups.write')" variant="outline" @click="deleteOpen = true">
        Supprimer le groupe
      </UiButton>
      <UiButton v-if="group && auth.can('groups.write')" variant="outline" @click="founderOpen = true">
        {{ group.is_founder ? 'Retirer le statut fondateur' : 'Marquer comme fondateur' }}
      </UiButton>
    </template>

    <p v-if="isLoading" class="text-muted-foreground">
      Chargement...
    </p>
    <p v-else-if="errorText" class="text-destructive" role="alert">
      {{ errorText }}
    </p>

    <template v-else-if="group">
      <div class="flex flex-wrap items-center gap-2 mb-4 text-sm">
        <UiBadge :variant="group.type === 'TONTINE' ? 'default' : 'secondary'">
          {{ GROUP_TYPE_LABELS[group.type] }}
        </UiBadge>
        <UiBadge v-if="group.is_founder" variant="outline">
          Fondateur
        </UiBadge>
        <UiBadge v-if="group.deleted_at" variant="destructive">
          Supprimé le {{ formatDate(group.deleted_at) }}
        </UiBadge>
        <UiBadge v-else-if="group.is_archived" variant="secondary">
          Archivé{{ group.archived_at ? ` le ${formatDate(group.archived_at)}` : '' }}
        </UiBadge>
      </div>

      <UiTabs v-model="tab">
        <UiTabsList class="mb-4 max-w-full justify-start overflow-x-auto">
          <UiTabsTrigger value="overview">
            Vue d'ensemble
          </UiTabsTrigger>
          <UiTabsTrigger value="members">
            Membres ({{ group.counters.members_count }})
          </UiTabsTrigger>
          <UiTabsTrigger value="expenses">
            Dépenses
          </UiTabsTrigger>
          <UiTabsTrigger v-if="group.type === 'SPLIT_BILL'" value="settlements">
            Règlements
          </UiTabsTrigger>
          <UiTabsTrigger v-if="group.type === 'TONTINE'" value="cycles">
            Cycles ({{ group.counters.cycles_count }})
          </UiTabsTrigger>
          <UiTabsTrigger value="journal">
            Journal
          </UiTabsTrigger>
          <UiTabsTrigger v-if="group.type === 'TONTINE'" value="bureau">
            Bureau
          </UiTabsTrigger>
        </UiTabsList>

        <UiTabsContent value="overview">
          <div class="grid gap-4 md:grid-cols-2">
            <UiCard>
              <UiCardHeader>
                <UiCardTitle class="text-base">
                  Groupe
                </UiCardTitle>
              </UiCardHeader>
              <UiCardContent>
                <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt class="text-muted-foreground">
                    Description
                  </dt>
                  <dd>{{ group.description || 'Aucune' }}</dd>
                  <dt class="text-muted-foreground">
                    Catégorie
                  </dt>
                  <dd>{{ group.category || 'Aucune' }}</dd>
                  <dt class="text-muted-foreground">
                    Devise
                  </dt>
                  <dd>{{ group.base_currency }}</dd>
                  <dt class="text-muted-foreground">
                    Créé par
                  </dt>
                  <dd>
                    <RouterLink v-if="group.created_by" :to="`/users/${group.created_by.id}`" class="hover:underline">
                      {{ group.created_by.name ?? 'Sans nom' }}
                    </RouterLink>
                    <template v-else>
                      Compte supprimé
                    </template>
                  </dd>
                  <dt class="text-muted-foreground">
                    Dernière activité
                  </dt>
                  <dd>{{ formatDateTime(group.last_activity) }}</dd>
                </dl>
              </UiCardContent>
            </UiCard>
            <UiCard>
              <UiCardHeader>
                <UiCardTitle class="text-base">
                  Chiffres
                </UiCardTitle>
              </UiCardHeader>
              <UiCardContent>
                <dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
                  <dt>Membres</dt>
                  <dd class="tabular-nums">
                    {{ group.counters.members_count }}
                  </dd>
                  <dt>Dont sans l'application</dt>
                  <dd class="tabular-nums">
                    {{ group.counters.ghosts_count }}
                  </dd>
                  <dt>Dépenses</dt>
                  <dd class="tabular-nums">
                    {{ group.counters.expenses_count }}
                  </dd>
                  <dt>Cycles</dt>
                  <dd class="tabular-nums">
                    {{ group.counters.cycles_count }}
                  </dd>
                  <dt>Liens d'invitation actifs</dt>
                  <dd class="tabular-nums">
                    {{ group.counters.active_invite_tokens }}
                  </dd>
                  <dt>SMS envoyés pour ce groupe</dt>
                  <dd class="tabular-nums">
                    {{ group.counters.sms_sent }}
                  </dd>
                  <template v-if="group.type === 'TONTINE'">
                    <dt>Attestations émises</dt>
                    <dd class="tabular-nums">
                      {{ group.counters.attestations_issued ?? 0 }}
                    </dd>
                  </template>
                </dl>
              </UiCardContent>
            </UiCard>
            <UiCard v-if="group.pass" class="md:col-span-2">
              <UiCardHeader>
                <UiCardTitle class="text-base">
                  Pass du cycle {{ group.pass.cycle_number }}
                </UiCardTitle>
              </UiCardHeader>
              <UiCardContent>
                <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <template v-for="row in passRows(group.pass)" :key="row.label">
                    <dt class="text-muted-foreground">
                      {{ row.label }}
                    </dt>
                    <dd>{{ row.value }}</dd>
                  </template>
                </dl>
              </UiCardContent>
            </UiCard>
          </div>
        </UiTabsContent>
        <UiTabsContent value="members">
          <GroupMembersTab :group-id="group.id" />
        </UiTabsContent>
        <UiTabsContent value="expenses">
          <GroupExpensesTab :group-id="group.id" />
        </UiTabsContent>
        <UiTabsContent v-if="group.type === 'SPLIT_BILL'" value="settlements">
          <GroupSettlementsTab :group-id="group.id" :currency="group.base_currency" />
        </UiTabsContent>
        <UiTabsContent v-if="group.type === 'TONTINE'" value="cycles">
          <GroupCyclesTab :group-id="group.id" :currency="group.base_currency" />
        </UiTabsContent>
        <UiTabsContent value="journal">
          <GroupJournalTab :group-id="group.id" :currency="group.base_currency" :split="group.type !== 'TONTINE'" />
        </UiTabsContent>
        <UiTabsContent v-if="group.type === 'TONTINE'" value="bureau">
          <GroupBureauTab :group-id="group.id" :currency="group.base_currency" />
        </UiTabsContent>
      </UiTabs>

      <ReasonDialog
        v-model:open="restoreOpen"
        title="Restaurer ce groupe ?"
        description="Ses membres le retrouvent dans leurs groupes, et un cycle de tontine suspendu par la suppression reprend. L'action est tracée dans le journal d'audit."
        confirm-text="Restaurer"
        :loading="restoring"
        @confirm="confirmRestore"
      />

      <ReasonDialog
        v-model:open="deleteOpen"
        title="Supprimer ce groupe créé par erreur ?"
        description="Il disparaît pour tous ses membres, avec ses notifications, sans qu'ils soient prévenus, et un cycle de tontine en cours est suspendu. Refusé si de l'argent a été enregistré dans le groupe. Restaurable, tracé dans le journal d'audit."
        confirm-text="Supprimer"
        :loading="deleting"
        @confirm="confirmDelete"
      />

      <ReasonDialog
        v-model:open="founderOpen"
        :required="false"
        :title="nextFounder ? 'Marquer ce groupe comme fondateur ?' : 'Retirer le statut fondateur ?'"
        description="Un groupe fondateur reçoit tout son premier cycle avec le Pass. L'action est tracée dans le journal d'audit."
        :confirm-text="nextFounder ? 'Marquer fondateur' : 'Retirer'"
        :loading="isPending"
        @confirm="confirmFounder"
      />
    </template>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: groups.read
</route>
