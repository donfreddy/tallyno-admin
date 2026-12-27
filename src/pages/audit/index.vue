<script setup lang="ts">
import { BasicPage } from '@/components/global-layout'
import SimplePagination from '@/components/simple-pagination.vue'
import { AUDIT_ACTION_OPTIONS, AUDIT_TARGET_LABELS, auditActionLabel, auditAdminLabel, auditTargetLabel, shortId } from '@/pages/users/utils/labels'
import { ApiError } from '@/services/api-client'
import { useAuditAdminsQuery, useAuditLogsQuery } from '@/services/api/audit.api'
import { formatDateTime } from '@/utils/format'

const TARGET_TYPES = ['', ...Object.keys(AUDIT_TARGET_LABELS)]
const TARGET_LINKS: Record<string, string> = { User: '/users', Group: '/groups' }

const targetType = useUrlState('target', '', TARGET_TYPES)
const action = useUrlState('action', '')
const adminId = useUrlState('admin', '')
const from = useUrlState('from', '')
const to = useUrlState('to', '')
const page = ref(1)
watch([targetType, action, adminId, from, to], () => {
  page.value = 1
})

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DAY = /^\d{4}-\d{2}-\d{2}$/
const filtersValid = computed(() =>
  (adminId.value === '' || UUID.test(adminId.value))
  && (from.value === '' || DAY.test(from.value))
  && (to.value === '' || DAY.test(to.value))
  && (from.value === '' || to.value === '' || from.value <= to.value))

// A shared link can name an action or an admin the lists do not hold (yet): keep it selectable.
const actionOptions = computed(() => action.value && !AUDIT_ACTION_OPTIONS.some(o => o.value === action.value)
  ? [{ value: action.value, label: action.value }, ...AUDIT_ACTION_OPTIONS]
  : AUDIT_ACTION_OPTIONS)
const { data: admins } = useAuditAdminsQuery()
const adminOptions = computed(() => {
  const list = (admins.value ?? []).map(a => ({ value: a.id, label: auditAdminLabel(a) }))
  return adminId.value && !list.some(o => o.value === adminId.value)
    ? [{ value: adminId.value, label: auditAdminLabel({ id: adminId.value, name: null }) }, ...list]
    : list
})

const { data, isLoading, isFetching, error } = useAuditLogsQuery(() => filtersValid.value
  ? {
      target_type: targetType.value || undefined,
      action: action.value || undefined,
      admin_user_id: adminId.value || undefined,
      from: from.value || undefined,
      to: to.value || undefined,
      page: page.value,
      page_size: 20,
    }
  : null)

function selectValue(event: Event): string {
  return (event.target as HTMLSelectElement).value
}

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
            <UiLabel for="audit-action">
              Action
            </UiLabel>
            <UiNativeSelect id="audit-action" :model-value="action" class="max-w-72" @change="action = selectValue($event)">
              <UiNativeSelectOption value="">
                Toutes
              </UiNativeSelectOption>
              <UiNativeSelectOption v-for="o in actionOptions" :key="o.value" :value="o.value">
                {{ o.label }}
              </UiNativeSelectOption>
            </UiNativeSelect>
          </div>
          <div class="grid gap-1">
            <UiLabel for="audit-admin">
              Administrateur
            </UiLabel>
            <UiNativeSelect id="audit-admin" :model-value="adminId" class="max-w-60" @change="adminId = selectValue($event)">
              <UiNativeSelectOption value="">
                Tous
              </UiNativeSelectOption>
              <UiNativeSelectOption v-for="o in adminOptions" :key="o.value" :value="o.value">
                {{ o.label }}
              </UiNativeSelectOption>
            </UiNativeSelect>
          </div>
          <div class="grid gap-1">
            <UiLabel for="audit-target">
              Sur
            </UiLabel>
            <UiNativeSelect id="audit-target" :model-value="targetType" @change="targetType = selectValue($event)">
              <UiNativeSelectOption v-for="t in TARGET_TYPES" :key="t" :value="t">
                {{ t ? auditTargetLabel(t) : 'Tout' }}
              </UiNativeSelectOption>
            </UiNativeSelect>
          </div>
          <div class="grid gap-1">
            <UiLabel for="audit-from">
              Du
            </UiLabel>
            <UiInput id="audit-from" v-model="from" type="date" :max="to || undefined" />
          </div>
          <div class="grid gap-1">
            <UiLabel for="audit-to">
              Au
            </UiLabel>
            <UiInput id="audit-to" v-model="to" type="date" :min="from || undefined" />
          </div>
          <p v-if="!filtersValid" class="basis-full text-xs text-destructive">
            Filtres invalides : vérifiez l'administrateur et les dates.
          </p>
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
                  {{ auditTargetLabel(entry.target_type) }}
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
        <SimplePagination v-model:page="page" :pagination="data?.pagination" :busy="isFetching" noun="ligne" />
      </UiCardContent>
    </UiCard>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: audit.read
</route>
