<script setup lang="ts">
import { refDebounced } from '@vueuse/core'

import type { CountryCode } from '@/services/api/stats.api'
import type { UserPlan, UserSort } from '@/services/api/users.api'

import { BasicPage } from '@/components/global-layout'
import { ApiError } from '@/services/api-client'
import { useUsersQuery } from '@/services/api/users.api'
import { formatDate, formatDateTime } from '@/utils/format'

import ReleaseQuarantineDialog from './components/release-quarantine-dialog.vue'
import { displayName, SORT_OPTIONS } from './utils/labels'

const auth = useAuthStore()
const quarantineOpen = ref(false)

const COUNTRIES: ('' | CountryCode)[] = ['', 'CM', 'CI', 'SN', 'GA', 'GH', 'NG']
const PLANS: ('' | UserPlan)[] = ['', 'FREE', 'PRO']

const router = useRouter()
const qState = useUrlState('q', '')
const country = useUrlState<'' | CountryCode>('country', '', COUNTRIES)
const plan = useUrlState<'' | UserPlan>('plan', '', PLANS)
const deleted = useUrlState<'' | 'true'>('deleted', '', ['', 'true'])
const sort = useUrlState<UserSort>('sort', 'created_at:desc', SORT_OPTIONS.map(o => o.value))
const pageState = useUrlState('page', '1')

// Typing updates a local box, the URL (and the request) follow 300 ms after the last key.
const search = ref(qState.value)
const debouncedSearch = refDebounced(search, 300)
watch(debouncedSearch, (value) => {
  qState.value = value.trim()
  pageState.value = '1'
})

const page = computed(() => Math.max(1, Number.parseInt(pageState.value, 10) || 1))

const { data, isLoading, isFetching, error, refetch } = useUsersQuery(() => ({
  q: qState.value || undefined,
  country: country.value || undefined,
  plan: plan.value || undefined,
  deleted: deleted.value === 'true',
  sort: sort.value,
  page: page.value,
  page_size: 20,
}))

const items = computed(() => data.value?.items ?? [])
const pagination = computed(() => data.value?.pagination)

watch(pagination, (p) => {
  if (p && page.value > Math.max(p.total_pages, 1)) {
    pageState.value = String(Math.max(p.total_pages, 1))
  }
})

function reset(setter: () => void) {
  setter()
  pageState.value = '1'
}

const errorText = computed(() => {
  const e = error.value
  if (!e) {
    return null
  }
  return e instanceof ApiError && e.status === 404
    ? 'Le serveur ne propose pas encore la liste des utilisateurs (GET /admin/users).'
    : e instanceof ApiError ? e.message : 'Chargement impossible.'
})

// A phone search is an exact match on the full number (no suffix: it would let a digit-by-digit walk
// rebuild numbers without the audited reveal). Tell the admin instead of showing an empty list.
const searchHint = computed(() => {
  const q = search.value.trim()
  if (!q || /[a-z]/i.test(q)) {
    return ''
  }
  const digits = q.replace(/\D/g, '')
  return digits.length > 0 && digits.length < 8
    ? 'Pour chercher par numéro, saisissez-le en entier avec l\'indicatif (+237...).'
    : ''
})

function open(id: string) {
  void router.push(`/users/${id}`)
}
</script>

<template>
  <BasicPage
    title="Utilisateurs"
    description="Le numéro de téléphone est la clé du compte. Il est masqué dans la liste, et la recherche par numéro exige le numéro entier. Un code support (8 caractères que l'utilisateur lit dans l'app) retrouve aussi le compte ; faites-le précéder de # s'il ne contient que des chiffres."
    sticky
  >
    <template v-if="auth.can('phones.release')" #actions>
      <UiButton variant="outline" @click="quarantineOpen = true">
        Lever une quarantaine
      </UiButton>
    </template>

    <UiCard>
      <UiCardContent class="grid gap-4">
        <div class="flex flex-wrap items-end gap-3">
          <div class="grid flex-1 min-w-56 gap-1">
            <UiLabel for="user-search">
              Recherche
            </UiLabel>
            <UiInput id="user-search" v-model="search" placeholder="Numéro complet, code support (#A1B2C3D4) ou nom" />
            <p v-if="searchHint" class="text-xs text-muted-foreground">
              {{ searchHint }}
            </p>
          </div>
          <UiNativeSelect
            aria-label="Pays"
            :model-value="country"
            @change="reset(() => country = ($event.target as HTMLSelectElement).value as '' | CountryCode)"
          >
            <UiNativeSelectOption v-for="c in COUNTRIES" :key="c" :value="c">
              {{ c || 'Tous pays' }}
            </UiNativeSelectOption>
          </UiNativeSelect>
          <UiNativeSelect
            aria-label="Plan"
            :model-value="plan"
            @change="reset(() => plan = ($event.target as HTMLSelectElement).value as '' | UserPlan)"
          >
            <UiNativeSelectOption v-for="p in PLANS" :key="p" :value="p">
              {{ p || 'Tous plans' }}
            </UiNativeSelectOption>
          </UiNativeSelect>
          <UiNativeSelect
            aria-label="Tri"
            :model-value="sort"
            @change="reset(() => sort = ($event.target as HTMLSelectElement).value as UserSort)"
          >
            <UiNativeSelectOption v-for="o in SORT_OPTIONS" :key="o.value" :value="o.value">
              {{ o.label }}
            </UiNativeSelectOption>
          </UiNativeSelect>
          <label class="flex items-center gap-2 text-sm">
            <UiCheckbox
              :model-value="deleted === 'true'"
              @update:model-value="reset(() => deleted = $event === true ? 'true' : '')"
            />
            Comptes supprimés
          </label>
        </div>

        <div class="overflow-x-auto">
          <UiTable>
            <UiTableHeader>
              <UiTableRow>
                <UiTableHead>Utilisateur</UiTableHead>
                <UiTableHead>Téléphone</UiTableHead>
                <UiTableHead>Pays</UiTableHead>
                <UiTableHead>Plan</UiTableHead>
                <UiTableHead class="text-right">
                  Groupes
                </UiTableHead>
                <UiTableHead>Inscrit</UiTableHead>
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
                  Aucun utilisateur ne correspond.
                </UiTableCell>
              </UiTableRow>
              <UiTableRow
                v-for="u in items"
                :key="u.id"
                :class="u.deleted_at ? 'opacity-60' : 'cursor-pointer hover:bg-muted/50'"
                :tabindex="u.deleted_at ? undefined : 0"
                @click="!u.deleted_at && open(u.id)"
                @keydown.enter="!u.deleted_at && open(u.id)"
              >
                <UiTableCell class="font-medium whitespace-nowrap">
                  {{ displayName(u) }}
                  <UiBadge v-if="u.suspended_at" variant="destructive" class="ml-2">
                    Suspendu
                  </UiBadge>
                </UiTableCell>
                <UiTableCell class="font-mono text-xs whitespace-nowrap">
                  {{ u.phone_masked ?? 'Anonymisé' }}
                </UiTableCell>
                <UiTableCell>{{ u.country_code ?? '' }}</UiTableCell>
                <UiTableCell>
                  <UiBadge :variant="u.plan === 'PRO' ? 'default' : 'secondary'">
                    {{ u.plan }}
                  </UiBadge>
                </UiTableCell>
                <UiTableCell class="text-right tabular-nums">
                  {{ u.groups_count }}
                </UiTableCell>
                <UiTableCell class="whitespace-nowrap text-muted-foreground">
                  {{ formatDate(u.created_at) }}
                </UiTableCell>
                <UiTableCell class="whitespace-nowrap text-muted-foreground">
                  {{ u.last_seen_at ? formatDateTime(u.last_seen_at) : 'Jamais' }}
                </UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
        </div>

        <div v-if="pagination" class="flex items-center justify-between">
          <span class="text-sm text-muted-foreground">
            {{ pagination.total_items.toLocaleString('fr-FR') }} utilisateur(s), page {{ pagination.current_page }} sur {{ Math.max(pagination.total_pages, 1) }}
          </span>
          <div class="flex gap-2">
            <UiButton variant="outline" size="sm" :disabled="!pagination.has_previous || isFetching" @click="pageState = String(page - 1)">
              Précédent
            </UiButton>
            <UiButton variant="outline" size="sm" :disabled="!pagination.has_next || isFetching" @click="pageState = String(page + 1)">
              Suivant
            </UiButton>
          </div>
        </div>
      </UiCardContent>
    </UiCard>
    <ReleaseQuarantineDialog v-model:open="quarantineOpen" />
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: users.read
</route>
