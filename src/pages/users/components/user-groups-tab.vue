<script setup lang="ts">
import { useUserGroupsQuery } from '@/services/api/users.api'
import { formatDate } from '@/utils/format'

import { tontineRoleLabel, tontineStatusLabel } from '../utils/labels'

const props = defineProps<{ userId: string }>()
const { data, isLoading, error } = useUserGroupsQuery(() => props.userId)
</script>

<template>
  <UiCard>
    <UiCardContent class="px-0 overflow-x-auto">
      <UiTable>
        <UiTableHeader>
          <UiTableRow>
            <UiTableHead>Groupe</UiTableHead>
            <UiTableHead>Type</UiTableHead>
            <UiTableHead>Rôle</UiTableHead>
            <UiTableHead>Rôle tontine</UiTableHead>
            <UiTableHead>Statut</UiTableHead>
            <UiTableHead>Depuis</UiTableHead>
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
              Chargement impossible.
            </UiTableCell>
          </UiTableRow>
          <UiTableRow v-else-if="!data?.length">
            <UiTableCell colspan="6" class="text-center text-muted-foreground">
              Cet utilisateur n'est dans aucun groupe.
            </UiTableCell>
          </UiTableRow>
          <UiTableRow v-for="g in data" :key="g.group_id">
            <UiTableCell class="font-medium">
              {{ g.group_name }}
              <UiBadge v-if="g.is_archived" variant="outline" class="ml-2">
                Archivé
              </UiBadge>
            </UiTableCell>
            <UiTableCell>
              <UiBadge :variant="g.group_type === 'TONTINE' ? 'default' : 'secondary'">
                {{ g.group_type === 'TONTINE' ? 'Tontine' : 'Dépenses' }}
              </UiBadge>
            </UiTableCell>
            <UiTableCell>{{ g.role === 'ADMIN' ? 'Admin' : 'Membre' }}</UiTableCell>
            <UiTableCell>{{ tontineRoleLabel(g.tontine_role) }}</UiTableCell>
            <UiTableCell>{{ tontineStatusLabel(g.tontine_member_status) }}</UiTableCell>
            <UiTableCell class="text-muted-foreground whitespace-nowrap">
              {{ formatDate(g.joined_at) }}
            </UiTableCell>
          </UiTableRow>
        </UiTableBody>
      </UiTable>
    </UiCardContent>
  </UiCard>
</template>
