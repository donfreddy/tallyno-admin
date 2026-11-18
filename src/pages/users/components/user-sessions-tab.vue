<script setup lang="ts">
import { toast } from 'vue-sonner'

import type { UserSession } from '@/services/api/users.api'

import ConfirmDialog from '@/components/confirm-dialog.vue'
import { ApiError } from '@/services/api-client'
import { useRevokeSession, useUserSessionsQuery } from '@/services/api/users.api'
import { formatDateTime } from '@/utils/format'

const props = defineProps<{ userId: string }>()
const auth = useAuthStore()
const { data, isLoading, error } = useUserSessionsQuery(() => props.userId)
const { mutateAsync: revoke, isPending } = useRevokeSession(() => props.userId)

const target = ref<UserSession | null>(null)
const open = computed({
  get: () => target.value !== null,
  set: (value) => {
    if (!value) {
      target.value = null
    }
  },
})

async function run() {
  const session = target.value
  if (!session) {
    return
  }
  try {
    await revoke({ sessionId: session.id })
    toast.success('Appareil déconnecté.')
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Déconnexion impossible.')
  }
}
</script>

<template>
  <UiCard>
    <UiCardContent class="px-0 overflow-x-auto">
      <UiTable>
        <UiTableHeader>
          <UiTableRow>
            <UiTableHead>Appareil</UiTableHead>
            <UiTableHead>Connecté le</UiTableHead>
            <UiTableHead>Dernière activité</UiTableHead>
            <UiTableHead>Expire</UiTableHead>
            <UiTableHead />
          </UiTableRow>
        </UiTableHeader>
        <UiTableBody>
          <UiTableRow v-if="isLoading">
            <UiTableCell colspan="5" class="text-center text-muted-foreground">
              Chargement...
            </UiTableCell>
          </UiTableRow>
          <UiTableRow v-else-if="error">
            <UiTableCell colspan="5" class="text-center text-destructive">
              Chargement impossible.
            </UiTableCell>
          </UiTableRow>
          <UiTableRow v-else-if="!data?.length">
            <UiTableCell colspan="5" class="text-center text-muted-foreground">
              Aucun appareil connecté.
            </UiTableCell>
          </UiTableRow>
          <UiTableRow v-for="s in data" :key="s.id">
            <UiTableCell class="font-medium">
              {{ s.device_name ?? 'Appareil inconnu' }}
              <UiBadge v-if="s.kind === 'ADMIN'" variant="outline" class="ml-2">
                Administration
              </UiBadge>
            </UiTableCell>
            <UiTableCell class="whitespace-nowrap">
              {{ formatDateTime(s.created_at) }}
            </UiTableCell>
            <UiTableCell class="whitespace-nowrap">
              {{ formatDateTime(s.last_used_at) }}
            </UiTableCell>
            <UiTableCell class="whitespace-nowrap text-muted-foreground">
              {{ s.expires_at ? formatDateTime(s.expires_at) : 'Jamais' }}
            </UiTableCell>
            <UiTableCell class="text-right">
              <UiButton v-if="auth.can('users.revoke_session')" size="sm" variant="outline" @click="target = s">
                Déconnecter
              </UiButton>
            </UiTableCell>
          </UiTableRow>
        </UiTableBody>
      </UiTable>
    </UiCardContent>
    <UiCardFooter>
      <p class="text-sm text-muted-foreground">
        Cas d'usage : téléphone perdu ou volé. Le jeton de l'appareil cesse de fonctionner et ses notifications s'arrêtent.
      </p>
    </UiCardFooter>
  </UiCard>

  <ConfirmDialog
    v-model:open="open"
    destructive
    :is-loading="isPending"
    cancel-button-text="Annuler"
    confirm-button-text="Déconnecter"
    @confirm="run"
  >
    <template #title>
      Déconnecter {{ target?.device_name ?? 'cet appareil' }} ?
    </template>
    <template #description>
      <p>L'utilisateur devra se reconnecter par code SMS sur cet appareil. Action enregistrée dans le journal d'audit.</p>
    </template>
  </ConfirmDialog>
</template>
