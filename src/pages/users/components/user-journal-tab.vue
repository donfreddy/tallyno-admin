<script setup lang="ts">
import { useAuditLogsQuery } from '@/services/api/audit.api'
import { formatDateTime } from '@/utils/format'

import { auditActionLabel, shortId } from '../utils/labels'

const props = defineProps<{ userId: string }>()

const page = ref(1)
const { data, isLoading, error, isFetching } = useAuditLogsQuery(() => ({
  target_type: 'User',
  target_id: props.userId,
  page: page.value,
  page_size: 20,
}))
const pagination = computed(() => data.value?.pagination)
</script>

<template>
  <UiCard>
    <UiCardContent class="px-0 overflow-x-auto">
      <UiTable>
        <UiTableHeader>
          <UiTableRow>
            <UiTableHead>Date</UiTableHead>
            <UiTableHead>Action</UiTableHead>
            <UiTableHead>Administrateur</UiTableHead>
            <UiTableHead>Motif</UiTableHead>
          </UiTableRow>
        </UiTableHeader>
        <UiTableBody>
          <UiTableRow v-if="isLoading">
            <UiTableCell colspan="4" class="text-center text-muted-foreground">
              Chargement...
            </UiTableCell>
          </UiTableRow>
          <UiTableRow v-else-if="error">
            <UiTableCell colspan="4" class="text-center text-destructive">
              Chargement impossible.
            </UiTableCell>
          </UiTableRow>
          <UiTableRow v-else-if="!data?.items.length">
            <UiTableCell colspan="4" class="text-center text-muted-foreground">
              Aucune consultation ni action de l'équipe sur ce compte.
            </UiTableCell>
          </UiTableRow>
          <UiTableRow v-for="entry in data?.items" :key="entry.id">
            <UiTableCell class="whitespace-nowrap text-muted-foreground">
              {{ formatDateTime(entry.created_at) }}
            </UiTableCell>
            <UiTableCell class="font-medium">
              {{ auditActionLabel(entry.action) }}
            </UiTableCell>
            <UiTableCell class="whitespace-nowrap">
              {{ entry.admin?.name ?? shortId(entry.admin_user_id) }}
            </UiTableCell>
            <UiTableCell>{{ entry.reason ?? '' }}</UiTableCell>
          </UiTableRow>
        </UiTableBody>
      </UiTable>
    </UiCardContent>
    <UiCardFooter v-if="pagination && pagination.total_pages > 1" class="flex items-center justify-between">
      <span class="text-sm text-muted-foreground">Page {{ pagination.current_page }} sur {{ pagination.total_pages }}</span>
      <div class="flex gap-2">
        <UiButton variant="outline" size="sm" :disabled="!pagination.has_previous || isFetching" @click="page -= 1">
          Précédent
        </UiButton>
        <UiButton variant="outline" size="sm" :disabled="!pagination.has_next || isFetching" @click="page += 1">
          Suivant
        </UiButton>
      </div>
    </UiCardFooter>
  </UiCard>
</template>
