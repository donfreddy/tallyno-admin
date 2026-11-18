<script setup lang="ts">
import { toast } from 'vue-sonner'

import type { AdminRole } from '@/constants/permissions'
import type { AdminEntry } from '@/services/api/admins.api'

import ConfirmDialog from '@/components/confirm-dialog.vue'
import { BasicPage } from '@/components/global-layout'
import { ADMIN_ROLE_HINTS, ADMIN_ROLE_LABELS } from '@/constants/permissions'
import { ApiError } from '@/services/api-client'
import { useAdminsQuery, useRevokeAdminRole } from '@/services/api/admins.api'
import { formatDateTime } from '@/utils/format'

const { data, isLoading, error } = useAdminsQuery()
const { mutateAsync: revoke, isPending } = useRevokeAdminRole()

const target = ref<AdminEntry | null>(null)
const open = computed({
  get: () => target.value !== null,
  set: (value) => {
    if (!value) {
      target.value = null
    }
  },
})

async function run() {
  const entry = target.value
  if (!entry?.user_id) {
    return
  }
  try {
    await revoke(entry.user_id)
    toast.success('Accès retiré. Ses sessions d\'administration sont fermées.')
  }
  catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Retrait impossible.')
  }
}

const roles = Object.keys(ADMIN_ROLE_LABELS) as AdminRole[]
</script>

<template>
  <BasicPage
    title="Administrateurs"
    description="Qui peut entrer dans cette administration, et avec quels droits."
    sticky
  >
    <div class="grid gap-4">
      <UiCard>
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Rôles
          </UiCardTitle>
        </UiCardHeader>
        <UiCardContent>
          <dl class="grid gap-2 text-sm">
            <div v-for="r in roles" :key="r" class="grid gap-0.5 sm:grid-cols-[12rem_1fr]">
              <dt class="font-medium">
                {{ ADMIN_ROLE_LABELS[r] }}
              </dt>
              <dd class="text-muted-foreground">
                {{ ADMIN_ROLE_HINTS[r] }}
              </dd>
            </div>
          </dl>
          <p class="mt-3 text-xs text-muted-foreground">
            Pour donner un rôle, ouvrez la fiche de l'utilisateur (recherche par numéro entier) et utilisez « Accès à l'administration ».
            Les administrateurs « configuration » viennent de la configuration de l'API : on ne peut ni les modifier ni les retirer ici.
          </p>
        </UiCardContent>
      </UiCard>

      <UiCard>
        <UiCardContent class="px-0 overflow-x-auto">
          <UiTable>
            <UiTableHeader>
              <UiTableRow>
                <UiTableHead>Administrateur</UiTableHead>
                <UiTableHead>Téléphone</UiTableHead>
                <UiTableHead>Rôle</UiTableHead>
                <UiTableHead>Origine</UiTableHead>
                <UiTableHead>Depuis</UiTableHead>
                <UiTableHead />
              </UiTableRow>
            </UiTableHeader>
            <UiTableBody>
              <UiTableRow v-if="isLoading">
                <UiTableCell colspan="6" class="text-center text-muted-foreground">
                  Chargement...
                </UiTableCell>
              </UiTableRow>
              <UiTableRow v-else-if="error">
                <UiTableCell colspan="6" class="text-center text-destructive">
                  {{ error instanceof ApiError ? error.message : 'Chargement impossible.' }}
                </UiTableCell>
              </UiTableRow>
              <UiTableRow v-for="a in data" :key="`${a.source}-${a.user_id ?? a.phone_masked}`">
                <UiTableCell class="font-medium whitespace-nowrap">
                  <RouterLink v-if="a.user_id" :to="`/users/${a.user_id}`" class="hover:underline">
                    {{ a.name ?? 'Sans nom' }}
                  </RouterLink>
                  <template v-else>
                    {{ a.name ?? 'Jamais connecté' }}
                  </template>
                  <UiBadge v-if="a.suspended" variant="destructive" class="ml-2">
                    Suspendu
                  </UiBadge>
                </UiTableCell>
                <UiTableCell class="font-mono text-xs whitespace-nowrap">
                  {{ a.phone_masked }}
                </UiTableCell>
                <UiTableCell>
                  <UiBadge :variant="a.role === 'SUPER_ADMIN' ? 'default' : 'secondary'">
                    {{ ADMIN_ROLE_LABELS[a.role] }}
                  </UiBadge>
                </UiTableCell>
                <UiTableCell>{{ a.source === 'env' ? 'Configuration' : 'Accordé ici' }}</UiTableCell>
                <UiTableCell class="whitespace-nowrap text-muted-foreground">
                  {{ a.granted_at ? formatDateTime(a.granted_at) : '' }}
                </UiTableCell>
                <UiTableCell class="text-right">
                  <UiButton v-if="a.source === 'db' && a.user_id" size="sm" variant="outline" @click="target = a">
                    Retirer l'accès
                  </UiButton>
                </UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </UiCardContent>
      </UiCard>
    </div>

    <ConfirmDialog
      v-model:open="open"
      destructive
      :is-loading="isPending"
      cancel-button-text="Annuler"
      confirm-button-text="Retirer l'accès"
      @confirm="run"
    >
      <template #title>
        Retirer l'accès de {{ target?.name ?? 'cet administrateur' }} ?
      </template>
      <template #description>
        <p>Il perd son rôle et ses sessions d'administration sont fermées. Son compte Tallyno reste inchangé. Action enregistrée dans le journal d'audit.</p>
      </template>
    </ConfirmDialog>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: admins.manage
</route>
