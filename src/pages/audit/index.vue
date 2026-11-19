<script setup lang="ts">
import { BasicPage } from '@/components/global-layout'
import SimplePagination from '@/components/simple-pagination.vue'
import { auditActionLabel, shortId } from '@/pages/users/utils/labels'
import { ApiError } from '@/services/api-client'
import { useAuditLogsQuery } from '@/services/api/audit.api'
import { formatDateTime } from '@/utils/format'

const TARGET_TYPES = ['', 'User', 'Group', 'TransactionPayment', 'Voucher', 'FeeGrid'] as const
const TARGET_LINKS: Record<string, string> = { User: '/users', Group: '/groups' }

const targetType = useUrlState<(typeof TARGET_TYPES)[number]>('target', '', TARGET_TYPES)
const action = useUrlState('action', '')
const adminId = useUrlState('admin', '')
const page = ref(1)
watch([targetType, action, adminId], () => {
  page.value = 1
})

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const adminFilterValid = computed(() => adminId.value === '' || UUID.test(adminId.value))

const { data, isLoading, isFetching, error } = useAuditLogsQuery(() => adminFilterValid.value
  ? {
      target_type: targetType.value || undefined,
      action: action.value.trim() || undefined,
      admin_user_id: adminId.value || undefined,
      page: page.value,
      page_size: 20,
    }
  : null)

function link(type: string, id: string | null): string | null {
  return id && TARGET_LINKS[type] ? `${TARGET_LINKS[type]}/${id}` : null
}

function metadataText(metadata: Record<string, unknown> | null): string {
  return metadata && Object.keys(metadata).length ? JSON.stringify(metadata, null, 2) : ''
}

const errorText = computed(() => {
  const e = error.value
  return !e ? null : e instanceof ApiError ? e.message : 'Chargement impossible.'
})
</script>

<template>
  <BasicPage
    title="Journal d'audit"
    description="Ce que l'équipe a fait et consulté. Les lignes ne se modifient ni ne se suppriment."
    sticky
  >
    <UiCard>
      <UiCardContent class="grid gap-4">
        <div class="flex flex-wrap items-end gap-3">
          <div class="grid gap-1">
            <UiLabel for="audit-target">
              Sur
            </UiLabel>
            <UiNativeSelect id="audit-target" :model-value="targetType" @change="targetType = ($event.target as HTMLSelectElement).value as (typeof TARGET_TYPES)[number]">
              <UiNativeSelectOption v-for="t in TARGET_TYPES" :key="t" :value="t">
                {{ t || 'Tout' }}
              </UiNativeSelectOption>
            </UiNativeSelect>
          </div>
          <div class="grid gap-1">
            <UiLabel for="audit-action">
              Action (code exact)
            </UiLabel>
            <UiInput id="audit-action" :model-value="action" placeholder="USER_PHONE_REVEAL" @change="action = ($event.target as HTMLInputElement).value" />
          </div>
          <div class="grid gap-1">
            <UiLabel for="audit-admin">
              Administrateur (identifiant)
            </UiLabel>
            <UiInput id="audit-admin" :model-value="adminId" placeholder="UUID" @change="adminId = ($event.target as HTMLInputElement).value.trim()" />
            <p v-if="!adminFilterValid" class="text-xs text-destructive">
              Identifiant invalide.
            </p>
          </div>
        </div>

        <div class="overflow-x-auto">
          <UiTable>
            <UiTableHeader>
              <UiTableRow>
                <UiTableHead>Date</UiTableHead>
                <UiTableHead>Action</UiTableHead>
                <UiTableHead>Administrateur</UiTableHead>
                <UiTableHead>Cible</UiTableHead>
                <UiTableHead>Motif</UiTableHead>
                <UiTableHead>Détail</UiTableHead>
              </UiTableRow>
            </UiTableHeader>
            <UiTableBody>
              <UiTableRow v-if="isLoading">
                <UiTableCell colspan="6" class="text-center text-muted-foreground">
                  Chargement...
                </UiTableCell>
              </UiTableRow>
              <UiTableRow v-else-if="errorText">
                <UiTableCell colspan="6" class="text-center text-destructive">
                  {{ errorText }}
                </UiTableCell>
              </UiTableRow>
              <UiTableRow v-else-if="!data?.items.length">
                <UiTableCell colspan="6" class="text-center text-muted-foreground">
                  Aucune ligne ne correspond.
                </UiTableCell>
              </UiTableRow>
              <UiTableRow v-for="entry in data?.items" :key="entry.id">
                <UiTableCell class="whitespace-nowrap text-muted-foreground">
                  {{ formatDateTime(entry.created_at) }}
                </UiTableCell>
                <UiTableCell class="font-medium">
                  {{ auditActionLabel(entry.action) }}
                  <div class="font-mono text-xs text-muted-foreground">
                    {{ entry.action }}
                  </div>
                </UiTableCell>
                <UiTableCell class="whitespace-nowrap">
                  <RouterLink :to="`/users/${entry.admin_user_id}`" class="hover:underline">
                    {{ entry.admin?.name ?? 'Sans nom' }}
                  </RouterLink>
                  <div class="font-mono text-xs text-muted-foreground">
                    {{ shortId(entry.admin_user_id) }}
                  </div>
                </UiTableCell>
                <UiTableCell class="whitespace-nowrap">
                  {{ entry.target_type }}
                  <template v-if="entry.target_id">
                    <RouterLink v-if="link(entry.target_type, entry.target_id)" :to="link(entry.target_type, entry.target_id)!" class="ml-1 font-mono text-xs hover:underline">
                      {{ shortId(entry.target_id) }}
                    </RouterLink>
                    <span v-else class="ml-1 font-mono text-xs text-muted-foreground">{{ shortId(entry.target_id) }}</span>
                  </template>
                </UiTableCell>
                <UiTableCell class="max-w-64 break-words">
                  {{ entry.reason ?? '' }}
                </UiTableCell>
                <UiTableCell>
                  <details v-if="metadataText(entry.metadata)">
                    <summary class="cursor-pointer text-sm text-muted-foreground">
                      Voir
                    </summary>
                    <pre class="mt-1 max-w-80 overflow-x-auto rounded bg-muted p-2 text-xs">{{ metadataText(entry.metadata) }}</pre>
                  </details>
                </UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </div>
        <SimplePagination v-model:page="page" :pagination="data?.pagination" :busy="isFetching" noun="ligne(s)" />
      </UiCardContent>
    </UiCard>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: audit.read
</route>
