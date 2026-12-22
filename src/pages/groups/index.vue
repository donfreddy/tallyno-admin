<script setup lang="ts">
import { refDebounced } from '@vueuse/core'

import type { GroupSort, GroupType } from '@/services/api/groups.api'
import type { CountryCode } from '@/services/api/stats.api'

import { BasicPage } from '@/components/global-layout'
import SimplePagination from '@/components/simple-pagination.vue'
import { ApiError } from '@/services/api-client'
import { useGroupsQuery } from '@/services/api/groups.api'
import { formatDate, formatDateTime } from '@/utils/format'

import { GROUP_TYPE_LABELS } from './utils/labels'

const COUNTRIES: ('' | CountryCode)[] = ['', 'CM', 'CI', 'SN', 'GA', 'GH', 'NG']
const TYPES: ('' | GroupType)[] = ['', 'SPLIT_BILL', 'TONTINE']
const DORMANT = ['', '7', '30', '90'] as const
const SORTS: { value: GroupSort, label: string }[] = [
  { value: 'created_at:desc', label: 'Création, récents d\'abord' },
  { value: 'created_at:asc', label: 'Création, anciens d\'abord' },
  { value: 'last_activity:desc', label: 'Dernière activité' },
]

const router = useRouter()
const qState = useUrlState('q', '')
const type = useUrlState<'' | GroupType>('type', '', TYPES)
const country = useUrlState<'' | CountryCode>('country', '', COUNTRIES)
const founder = useUrlState<'' | 'true' | 'false'>('founder', '', ['', 'true', 'false'])
const archived = useUrlState<'' | 'true'>('archived', '', ['', 'true'])
const dormant = useUrlState<(typeof DORMANT)[number]>('dormant', '', DORMANT)
const debt = useUrlState<'' | 'true'>('debt', '', ['', 'true'])
const sort = useUrlState<GroupSort>('sort', 'created_at:desc', SORTS.map(s => s.value))
const pageState = useUrlState('page', '1')

const search = ref(qState.value)
const debounced = refDebounced(search, 300)
watch(debounced, (value) => {
  qState.value = value.trim()
  pageState.value = '1'
})

const page = computed({
  get: () => Math.max(1, Number.parseInt(pageState.value, 10) || 1),
  set: (value) => {
    pageState.value = String(value)
  },
})

const { data, isLoading, isFetching, error, refetch } = useGroupsQuery(() => ({
  q: qState.value || undefined,
  type: type.value || undefined,
  country: country.value || undefined,
  is_founder: founder.value === '' ? undefined : founder.value === 'true',
  is_archived: archived.value === 'true',
  // "Inactive" only makes sense for live groups: the API refuses it together with archived.
  dormant_days: dormant.value && archived.value !== 'true' ? (Number(dormant.value) as 7 | 30 | 90) : undefined,
  has_active_debt: debt.value === 'true' ? true : undefined,
  sort: sort.value,
  page: page.value,
  page_size: 20,
}))

const items = computed(() => data.value?.items ?? [])
const pagination = computed(() => data.value?.pagination)

watch(pagination, (p) => {
  if (p && page.value > Math.max(p.total_pages, 1)) {
    page.value = Math.max(p.total_pages, 1)
  }
})

function reset(setter: () => void) {
  setter()
  pageState.value = '1'
}
function select(event: Event) {
  return (event.target as HTMLSelectElement).value
}

const errorText = computed(() => {
  const e = error.value
  if (!e) {
    return null
  }
  return e instanceof ApiError && e.status === 404
    ? 'Le serveur ne propose pas encore la liste des groupes (GET /admin/groups).'
    : e instanceof ApiError ? e.message : 'Chargement impossible.'
})
</script>

<template>
  <BasicPage
    title="Groupes"
    description="Groupes de dépenses et tontines. Le détail d'un groupe montre sa structure, pas ses montants par membre."
    sticky
  >
    <UiCard>
      <UiCardContent class="grid gap-4">
        <div class="flex flex-wrap items-end gap-3">
          <div class="grid flex-1 min-w-56 gap-1">
            <UiLabel for="group-search">
              Recherche
            </UiLabel>
            <UiInput id="group-search" v-model="search" placeholder="Nom du groupe" />
          </div>
          <UiNativeSelect aria-label="Type" :model-value="type" @change="reset(() => type = select($event) as '' | GroupType)">
            <UiNativeSelectOption v-for="t in TYPES" :key="t" :value="t">
              {{ t ? GROUP_TYPE_LABELS[t] : 'Tous types' }}
            </UiNativeSelectOption>
          </UiNativeSelect>
          <UiNativeSelect aria-label="Pays du créateur" :model-value="country" @change="reset(() => country = select($event) as '' | CountryCode)">
            <UiNativeSelectOption v-for="c in COUNTRIES" :key="c" :value="c">
              {{ c || 'Tous pays' }}
            </UiNativeSelectOption>
          </UiNativeSelect>
          <UiNativeSelect aria-label="Groupe fondateur" :model-value="founder" @change="reset(() => founder = select($event) as '' | 'true' | 'false')">
            <UiNativeSelectOption value="">
              Fondateur ou non
            </UiNativeSelectOption>
            <UiNativeSelectOption value="true">
              Fondateurs
            </UiNativeSelectOption>
            <UiNativeSelectOption value="false">
              Non fondateurs
            </UiNativeSelectOption>
          </UiNativeSelect>
          <UiNativeSelect aria-label="Inactivité" :disabled="archived === 'true'" :model-value="dormant" @change="reset(() => dormant = select($event) as (typeof DORMANT)[number])">
            <UiNativeSelectOption value="">
              Toute activité
            </UiNativeSelectOption>
            <UiNativeSelectOption v-for="d in ['7', '30', '90']" :key="d" :value="d">
              Inactifs depuis {{ d }} j
            </UiNativeSelectOption>
          </UiNativeSelect>
          <UiNativeSelect aria-label="Tri" :model-value="sort" @change="reset(() => sort = select($event) as GroupSort)">
            <UiNativeSelectOption v-for="s in SORTS" :key="s.value" :value="s.value">
              {{ s.label }}
            </UiNativeSelectOption>
          </UiNativeSelect>
          <label class="flex items-center gap-2 text-sm">
            <UiCheckbox :model-value="debt === 'true'" @update:model-value="reset(() => debt = $event === true ? 'true' : '')" />
            Avec dette active
          </label>
          <label class="flex items-center gap-2 text-sm">
            <UiCheckbox :model-value="archived === 'true'" @update:model-value="reset(() => { archived = $event === true ? 'true' : ''; if ($event === true) dormant = '' })" />
            Archivés ou supprimés
          </label>
        </div>

        <div class="overflow-x-auto">
          <UiTable>
            <UiTableHeader>
              <UiTableRow>
                <UiTableHead>Groupe</UiTableHead>
                <UiTableHead>Type</UiTableHead>
                <UiTableHead class="text-right">
                  Membres
                </UiTableHead>
                <UiTableHead>Créé par</UiTableHead>
                <UiTableHead>Cycle actif</UiTableHead>
                <UiTableHead>Créé le</UiTableHead>
                <UiTableHead>Dernière activité</UiTableHead>
              </UiTableRow>
            </UiTableHeader>
            <UiTableBody>
              <UiTableRow v-if="isLoading">
                <UiTableCell colspan="7" class="text-center text-muted-foreground">
                  Chargement...
                </UiTableCell>
              </UiTableRow>
              <UiTableRow v-else-if="errorText">
                <UiTableCell colspan="7" class="text-center">
                  <span class="text-destructive">{{ errorText }}</span>
                  <UiButton variant="link" @click="refetch()">
                    Réessayer
                  </UiButton>
                </UiTableCell>
              </UiTableRow>
              <UiTableRow v-else-if="!items.length">
                <UiTableCell colspan="7" class="text-center text-muted-foreground">
                  Aucun groupe ne correspond.
                </UiTableCell>
              </UiTableRow>
              <UiTableRow
                v-for="g in items"
                :key="g.id"
                class="cursor-pointer hover:bg-muted/50"
                tabindex="0"
                @click="router.push(`/groups/${g.id}`)"
                @keydown.enter="router.push(`/groups/${g.id}`)"
              >
                <UiTableCell class="font-medium whitespace-nowrap">
                  {{ g.name }}
                  <UiBadge v-if="g.is_founder" variant="outline" class="ml-2">
                    Fondateur
                  </UiBadge>
                  <UiBadge v-if="g.has_active_debt" variant="destructive" class="ml-2">
                    Dette
                  </UiBadge>
                  <UiBadge v-if="g.is_deleted" variant="destructive" class="ml-2">
                    Supprimé
                  </UiBadge>
                  <UiBadge v-else-if="g.is_archived" variant="secondary" class="ml-2">
                    Archivé
                  </UiBadge>
                </UiTableCell>
                <UiTableCell>
                  <UiBadge :variant="g.type === 'TONTINE' ? 'default' : 'secondary'">
                    {{ GROUP_TYPE_LABELS[g.type] }}
                  </UiBadge>
                </UiTableCell>
                <UiTableCell class="text-right tabular-nums">
                  {{ g.members_count }}
                </UiTableCell>
                <UiTableCell class="whitespace-nowrap">
                  {{ g.created_by?.name ?? (g.created_by ? 'Sans nom' : 'Compte supprimé') }}
                </UiTableCell>
                <UiTableCell>{{ g.active_cycle ? `Cycle ${g.active_cycle.cycle_number}` : '' }}</UiTableCell>
                <UiTableCell class="whitespace-nowrap text-muted-foreground">
                  {{ formatDate(g.created_at) }}
                </UiTableCell>
                <UiTableCell class="whitespace-nowrap text-muted-foreground">
                  {{ formatDateTime(g.last_activity) }}
                </UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </div>

        <SimplePagination v-model:page="page" :pagination="pagination" :busy="isFetching" noun="groupe(s)" />
      </UiCardContent>
    </UiCard>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: groups.read
</route>
