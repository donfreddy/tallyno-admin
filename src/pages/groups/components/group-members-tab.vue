<script setup lang="ts">
import { tontineRoleLabel, tontineStatusLabel } from '@/pages/users/utils/labels'
import { useGroupMembersQuery } from '@/services/api/groups.api'
import { formatDate } from '@/utils/format'

const props = defineProps<{ groupId: string }>()
const { data, isLoading, error } = useGroupMembersQuery(() => props.groupId)
</script>

<template>
  <UiCard>
    <UiCardContent class="px-0 overflow-x-auto">
      <UiTable>
        <UiTableHeader>
          <UiTableRow>
            <UiTableHead>Membre</UiTableHead>
            <UiTableHead>Téléphone</UiTableHead>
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
          <UiTableRow v-for="m in data?.items" :key="m.membership_id">
            <UiTableCell class="font-medium whitespace-nowrap">
              <RouterLink v-if="m.user_id" :to="`/users/${m.user_id}`" class="hover:underline">
                {{ m.display_name ?? 'Sans nom' }}
              </RouterLink>
              <template v-else>
                {{ m.display_name ?? 'Sans nom' }}
              </template>
              <UiBadge v-if="m.kind === 'GHOST'" variant="outline" class="ml-2">
                Sans l'app
              </UiBadge>
            </UiTableCell>
            <UiTableCell class="font-mono text-xs whitespace-nowrap">
              {{ m.phone_masked ?? 'Anonymisé' }}
            </UiTableCell>
            <UiTableCell>{{ m.role === 'ADMIN' ? 'Admin' : 'Membre' }}</UiTableCell>
            <UiTableCell>{{ tontineRoleLabel(m.tontine_role) }}</UiTableCell>
            <UiTableCell>{{ tontineStatusLabel(m.tontine_member_status) }}</UiTableCell>
            <UiTableCell class="whitespace-nowrap text-muted-foreground">
              {{ formatDate(m.joined_at) }}
            </UiTableCell>
          </UiTableRow>
        </UiTableBody>
      </UiTable>
    </UiCardContent>
    <UiCardFooter v-if="data?.truncated">
      <p class="text-sm text-muted-foreground">
        Liste coupée à 500 membres : le groupe en compte davantage.
      </p>
    </UiCardFooter>
  </UiCard>
</template>
