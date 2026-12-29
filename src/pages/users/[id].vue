<script setup lang="ts">
import { ArrowLeftIcon } from '@lucide/vue'
import { toast } from 'vue-sonner'

import type { AdminRole } from '@/constants/permissions'
import type { DeletionBlocker } from '@/services/api/users.api'

import { BasicPage } from '@/components/global-layout'
import ReasonDialog from '@/components/reason-dialog.vue'
import { ADMIN_ROLE_LABELS } from '@/constants/permissions'
import { ApiError } from '@/services/api-client'
import { useRevokeAdminRole, useSetAdminRole } from '@/services/api/admins.api'
import { useDeleteUser, useRestoreLoginNumber, useSuspendUser, useUnsuspendUser, useUserQuery } from '@/services/api/users.api'
import { formatAmount, formatDate, formatDateTime } from '@/utils/format'

import RevealPhoneDialog from './components/reveal-phone-dialog.vue'
import UserGroupsTab from './components/user-groups-tab.vue'
import UserJournalTab from './components/user-journal-tab.vue'
import UserMessagesTab from './components/user-messages-tab.vue'
import UserPaymentsTab from './components/user-payments-tab.vue'
import UserRecapTab from './components/user-recap-tab.vue'
import UserSessionsTab from './components/user-sessions-tab.vue'
import { deletionBlockersOf, deletionBlockerText, displayName, mutedFamiliesLabel, quietHoursLabel } from './utils/labels'

const TABS = ['overview', 'groups', 'devices', 'payments', 'messages', 'recap', 'journal'] as const

const route = useRoute('/users/[id]')
const userId = computed(() => route.params.id)
const tab = useUrlState<(typeof TABS)[number]>('tab', 'overview', TABS)
const auth = useAuthStore()

// A tab the admin has no permission for is never offered: a typed URL falls back to the overview.
function tabAllowed(t: (typeof TABS)[number]) {
  switch (t) {
    case 'payments': return auth.can('payments.read')
    case 'messages': return auth.can('comms.read')
    case 'journal': return auth.can('audit.read')
    case 'recap': return auth.can('groups.sensitive') || auth.can('comms.send')
    default: return true
  }
}
watch(tab, (value) => {
  if (!tabAllowed(value)) {
    tab.value = 'overview'
  }
}, { immediate: true })

const { data: user, isLoading, error } = useUserQuery(userId)

const { mutateAsync: suspend, isPending: suspending } = useSuspendUser(userId)
const { mutateAsync: unsuspend, isPending: unsuspending } = useUnsuspendUser(userId)
const { mutateAsync: setRole, isPending: settingRole } = useSetAdminRole()
const { mutateAsync: revokeRole, isPending: revokingRole } = useRevokeAdminRole()

const suspendOpen = ref(false)

// Newest first: the last change, when it was applied, can be undone (an account taken over).
const { mutateAsync: restoreLogin, isPending: restoring } = useRestoreLoginNumber(userId)
const restoreOpen = ref(false)
const canRestoreLogin = computed(() =>
  Boolean(user.value && !user.value.deleted_at && auth.can('users.restore_login')
    && user.value.login_number_changes?.[0]?.status === 'APPLIED'),
)
async function confirmRestoreLogin(reason: string) {
  try {
    const { restored, revoked } = await restoreLogin({ reason })
    toast.success(`Le ${restored} est de nouveau le numéro de connexion. ${revoked} appareil(s) déconnecté(s).`)
  }
  catch (e) {
    toast.error(messageOf(e, 'Retour impossible.'))
  }
}

const { mutateAsync: deleteUser, isPending: deleting } = useDeleteUser(userId)
const deleteOpen = ref(false)
// Filled by a 409: what must be settled before the account can go.
const blockers = ref<DeletionBlocker[]>([])

async function confirmDelete(reason: string) {
  blockers.value = []
  try {
    await deleteUser({ reason })
    toast.success('Compte supprimé. Ses numéros sont en quarantaine pour 180 jours.')
  }
  catch (e) {
    blockers.value = e instanceof ApiError && e.status === 409 ? deletionBlockersOf(e.details) : []
    toast.error(blockers.value.length ? 'Suppression impossible : de l\'argent est encore en jeu.' : messageOf(e, 'Suppression impossible.'))
  }
}
const roleChoice = ref<AdminRole>('SUPPORT')
const roles = Object.keys(ADMIN_ROLE_LABELS) as AdminRole[]

function messageOf(e: unknown, fallback: string) {
  return e instanceof ApiError ? e.message : fallback
}

async function toggleSuspension(reason: string) {
  const suspended = Boolean(user.value?.suspended_at)
  try {
    if (suspended) {
      await unsuspend({ reason })
      toast.success('Suspension levée.')
    }
    else {
      await suspend({ reason })
      toast.success('Compte suspendu. Ses appareils sont déconnectés.')
    }
  }
  catch (e) {
    toast.error(messageOf(e, 'Action impossible.'))
  }
}

// Granting, changing or removing a role asks for a reason first (audited by the API).
const roleAction = ref<'grant' | 'remove' | null>(null)
const roleDialogOpen = computed({
  get: () => roleAction.value !== null,
  set: (open) => {
    if (!open) {
      roleAction.value = null
    }
  },
})

async function confirmRole(reason: string) {
  if (roleAction.value === 'grant') {
    await grantRole(reason)
  }
  else if (roleAction.value === 'remove') {
    await removeRole(reason)
  }
}

async function grantRole(reason: string) {
  try {
    await setRole({ userId: userId.value, role: roleChoice.value, reason })
    toast.success('Rôle enregistré.')
  }
  catch (e) {
    toast.error(messageOf(e, 'Enregistrement impossible.'))
  }
}

async function removeRole(reason: string) {
  try {
    await revokeRole({ userId: userId.value, reason })
    toast.success('Accès retiré.')
  }
  catch (e) {
    toast.error(messageOf(e, 'Retrait impossible.'))
  }
}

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
      <UiButton v-if="user && !user.deleted_at && !revealedPhone && auth.can('users.reveal')" @click="revealOpen = true">
        Voir le numéro complet
      </UiButton>
      <UiButton
        v-if="user && !user.deleted_at && auth.can('users.suspend') && (user.suspended_at || !user.admin_role)"
        :variant="user.suspended_at ? 'default' : 'destructive'"
        @click="suspendOpen = true"
      >
        {{ user.suspended_at ? 'Lever la suspension' : 'Suspendre le compte' }}
      </UiButton>
      <UiButton
        v-if="user && !user.deleted_at && !user.admin_role && auth.can('users.delete')"
        variant="destructive"
        @click="deleteOpen = true"
      >
        Supprimer le compte
      </UiButton>
    </template>

    <p v-if="isLoading" class="text-muted-foreground">
      Chargement...
    </p>
    <p v-else-if="errorText" class="text-destructive" role="alert">
      {{ errorText }}
    </p>

    <template v-else-if="user">
      <div v-if="blockers.length && !user.deleted_at" class="mb-4 rounded-md border border-destructive/60 p-3 text-sm" role="alert">
        <p class="font-medium">
          Le compte ne peut pas encore être supprimé
        </p>
        <p class="text-muted-foreground">
          De l'argent d'autres membres en dépend. À régler d'abord :
        </p>
        <ul class="mt-2 grid gap-1">
          <li v-for="(b, i) in blockers" :key="i">
            {{ deletionBlockerText(b, formatAmount) }}
          </li>
        </ul>
      </div>
      <div class="flex flex-wrap items-center gap-3 mb-4 text-sm">
        <UiBadge v-if="user.deleted_at" variant="destructive">
          Compte supprimé
        </UiBadge>
        <UiBadge v-if="user.suspended_at" variant="destructive">
          Suspendu depuis le {{ formatDateTime(user.suspended_at) }}
        </UiBadge>
        <UiBadge v-if="user.admin_role" variant="outline">
          {{ ADMIN_ROLE_LABELS[user.admin_role] }}
        </UiBadge>
        <UiBadge v-else :variant="user.subscription?.plan === 'PRO' ? 'default' : 'secondary'">
          {{ user.subscription?.plan ?? 'FREE' }}
        </UiBadge>
        <span class="font-mono">{{ revealedPhone ?? user.phone_masked ?? 'Numéro anonymisé' }}</span>
        <span v-if="user.support_code" class="font-mono text-muted-foreground">Code support {{ user.support_code }}</span>
        <span v-if="user.referred_by" class="text-muted-foreground">Parrainé par {{ user.referred_by.name ?? 'un utilisateur' }}</span>
      </div>

      <UiTabs v-model="tab">
        <UiTabsList class="mb-4 max-w-full justify-start overflow-x-auto">
          <UiTabsTrigger value="overview">
            Vue d'ensemble
          </UiTabsTrigger>
          <UiTabsTrigger value="groups">
            Groupes ({{ user.counters.groups_count }})
          </UiTabsTrigger>
          <UiTabsTrigger value="devices">
            Appareils ({{ user.counters.active_sessions }})
          </UiTabsTrigger>
          <UiTabsTrigger v-if="auth.can('payments.read')" value="payments">
            Paiements
          </UiTabsTrigger>
          <UiTabsTrigger v-if="tabAllowed('messages')" value="messages">
            Messages
          </UiTabsTrigger>
          <UiTabsTrigger v-if="tabAllowed('recap')" value="recap">
            Bilan
          </UiTabsTrigger>
          <UiTabsTrigger v-if="auth.can('audit.read')" value="journal">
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
                <template v-if="user.login_number_changes?.length">
                  <p class="mt-2 text-muted-foreground">
                    Changements de numéro de connexion
                  </p>
                  <div v-for="(c, i) in user.login_number_changes" :key="`lnc-${i}`" class="flex items-center justify-between gap-2" data-test="login-number-change">
                    <span class="font-mono">{{ c.from_masked }} → {{ c.to_masked }}</span>
                    <span class="flex items-center gap-2">
                      <span class="text-muted-foreground">{{ formatDateTime(c.status === 'PENDING' ? c.effective_at : c.requested_at) }}</span>
                      <UiBadge v-if="c.status === 'APPLIED'">Fait</UiBadge>
                      <UiBadge v-else-if="c.status === 'PENDING'" variant="secondary">En attente</UiBadge>
                      <UiBadge v-else variant="outline">Annulé</UiBadge>
                    </span>
                  </div>
                  <UiButton
                    v-if="canRestoreLogin"
                    class="mt-2"
                    variant="destructive"
                    size="sm"
                    data-test="restore-login-number"
                    @click="restoreOpen = true"
                  >
                    Rétablir l'ancien numéro
                  </UiButton>
                </template>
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
                  <template v-if="user.notification_settings">
                    <dt class="text-muted-foreground">
                      Heures calmes
                    </dt>
                    <dd data-test="quiet-hours">
                      {{ quietHoursLabel(user.notification_settings) }}
                    </dd>
                    <dt class="text-muted-foreground">
                      Notifications coupées
                    </dt>
                    <dd data-test="muted-families">
                      {{ mutedFamiliesLabel(user.notification_settings) }}
                    </dd>
                  </template>
                </dl>
              </UiCardContent>
            </UiCard>
          </div>

          <UiCard v-if="auth.can('admins.manage') && !user.deleted_at" class="mt-4">
            <UiCardHeader>
              <UiCardTitle class="text-base">
                Accès à l'administration
              </UiCardTitle>
              <UiCardDescription>
                {{ user.admin_role ? `Rôle actuel : ${ADMIN_ROLE_LABELS[user.admin_role]}.` : 'Ce compte n\'a aucun accès à l\'administration.' }}
                Un administrateur de la configuration de l'API ne peut pas être modifié ici.
              </UiCardDescription>
            </UiCardHeader>
            <UiCardContent class="flex flex-wrap items-end gap-3">
              <div class="grid gap-1">
                <UiLabel for="role-choice">
                  Rôle
                </UiLabel>
                <UiNativeSelect id="role-choice" :model-value="roleChoice" @change="roleChoice = ($event.target as HTMLSelectElement).value as AdminRole">
                  <UiNativeSelectOption v-for="r in roles" :key="r" :value="r">
                    {{ ADMIN_ROLE_LABELS[r] }}
                  </UiNativeSelectOption>
                </UiNativeSelect>
              </div>
              <UiButton :disabled="settingRole || Boolean(user.suspended_at)" @click="roleAction = 'grant'">
                {{ user.admin_role ? 'Changer le rôle' : 'Donner l\'accès' }}
              </UiButton>
              <UiButton v-if="user.admin_role" variant="outline" :disabled="revokingRole" @click="roleAction = 'remove'">
                Retirer l'accès
              </UiButton>
            </UiCardContent>
          </UiCard>
        </UiTabsContent>

        <UiTabsContent value="groups">
          <UserGroupsTab :user-id="user.id" />
        </UiTabsContent>
        <UiTabsContent value="devices">
          <UserSessionsTab :user-id="user.id" />
        </UiTabsContent>
        <UiTabsContent v-if="auth.can('payments.read')" value="payments">
          <UserPaymentsTab :user-id="user.id" />
        </UiTabsContent>
        <UiTabsContent v-if="tabAllowed('messages')" value="messages">
          <UserMessagesTab :user-id="user.id" />
        </UiTabsContent>
        <UiTabsContent v-if="tabAllowed('recap')" value="recap">
          <UserRecapTab :user-id="user.id" />
        </UiTabsContent>
        <UiTabsContent v-if="auth.can('audit.read')" value="journal">
          <UserJournalTab :user-id="user.id" />
        </UiTabsContent>
      </UiTabs>

      <RevealPhoneDialog v-model:open="revealOpen" :user-id="user.id" @revealed="revealedPhone = $event" />
      <ReasonDialog
        v-model:open="roleDialogOpen"
        :title="roleAction === 'remove' ? 'Retirer l\'accès à l\'administration ?' : 'Enregistrer ce rôle ?'"
        :description="roleAction === 'remove'
          ? 'Il perd son rôle et ses sessions d\'administration sont fermées. Action enregistrée dans le journal d\'audit.'
          : 'Un rôle d\'administration donne accès à des données personnelles. Action enregistrée dans le journal d\'audit.'"
        :confirm-text="roleAction === 'remove' ? 'Retirer l\'accès' : 'Enregistrer'"
        :loading="settingRole || revokingRole"
        @confirm="confirmRole"
      />
      <ReasonDialog
        v-model:open="deleteOpen"
        title="Supprimer ce compte ?"
        description="À faire seulement à la demande de la personne. Le compte est anonymisé comme depuis l'app : il quitte ses groupes, ses déclarations non confirmées sont annulées, ses numéros restent en quarantaine 180 jours. Irréversible. Action enregistrée dans le journal d'audit."
        confirm-text="Supprimer définitivement"
        :loading="deleting"
        @confirm="confirmDelete"
      />
      <ReasonDialog
        v-model:open="restoreOpen"
        title="Rétablir l'ancien numéro de connexion ?"
        description="Seulement si la personne n'a pas fait ce changement (compte pris). L'ancien numéro redevient le numéro de connexion, le nouveau est retiré du compte et tous ses appareils sont déconnectés. Préviens la personne : aucune notification n'est envoyée. Action enregistrée dans le journal d'audit."
        confirm-text="Rétablir"
        :loading="restoring"
        @confirm="confirmRestoreLogin"
      />
      <ReasonDialog
        v-model:open="suspendOpen"
        :title="user.suspended_at ? 'Lever la suspension ?' : 'Suspendre ce compte ?'"
        :description="user.suspended_at
          ? 'La personne pourra se reconnecter par code SMS. Action enregistrée dans le journal d\'audit.'
          : 'La connexion est refusée et tous ses appareils sont déconnectés. Ses groupes et son historique ne changent pas. Action enregistrée dans le journal d\'audit.'"
        :confirm-text="user.suspended_at ? 'Lever la suspension' : 'Suspendre'"
        :loading="suspending || unsuspending"
        @confirm="toggleSuspension"
      />
    </template>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: users.read
</route>
