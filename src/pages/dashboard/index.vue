<script lang="ts" setup>
import type { CountryCode, PeriodDays, TimeseriesMetric } from '@/services/api/stats.api'

import { BasicPage } from '@/components/global-layout'
import { useRecapStatsQuery } from '@/services/api/recap.api'
import {
  useDeletionReasonsQuery,
  useFunnelQuery,
  useMessagesStatsQuery,
  useOverviewQuery,
  useRetentionQuery,
  useTimeseriesQuery,
  useTontineHealthQuery,
} from '@/services/api/stats.api'
import { count, formatAmount, formatDateTime } from '@/utils/format'

import type { CohortCell } from './utils/stats'

import KpiTile from './components/kpi-tile.vue'
import LineChart from './components/line-chart.vue'
import StatCard from './components/stat-card.vue'
import { cohortRows, computeDelta, deletionReasonRows, failureRate, funnelRows, liveTontinesTile, onTimeShare, retentionTile, trackedSinceText } from './utils/stats'

const auth = useAuthStore()

const PERIODS = ['7', '30', '90'] as const
const COUNTRIES: { value: '' | CountryCode, label: string }[] = [
  { value: '', label: 'Tous les pays' },
  { value: 'CM', label: 'Cameroun' },
  { value: 'CI', label: 'Côte d\'Ivoire' },
  { value: 'SN', label: 'Sénégal' },
  { value: 'GA', label: 'Gabon' },
  { value: 'GH', label: 'Ghana' },
  { value: 'NG', label: 'Nigeria' },
]
const METRICS: { value: TimeseriesMetric, label: string }[] = [
  { value: 'signups', label: 'Inscriptions' },
  { value: 'groups_created', label: 'Groupes créés' },
  { value: 'rounds_opened', label: 'Tours ouverts' },
  { value: 'rounds_settled', label: 'Tours soldés' },
]

const period = useUrlState<(typeof PERIODS)[number]>('period', '30', PERIODS)
const country = useUrlState<'' | CountryCode>('country', '', COUNTRIES.map(c => c.value))
const metric = useUrlState<TimeseriesMetric>('metric', 'signups', METRICS.map(m => m.value))

const params = computed(() => ({
  period_days: Number(period.value) as PeriodDays,
  country: country.value || undefined,
}))

const overview = useOverviewQuery(params)
const series = useTimeseriesQuery(() => ({ ...params.value, metric: metric.value }))
const funnel = useFunnelQuery(params)
const health = useTontineHealthQuery(params)
const messages = useMessagesStatsQuery(() => ({ period_days: params.value.period_days }))
const recap = useRecapStatsQuery()
const retention = useRetentionQuery(() => ({ country: params.value.country }))
const nextWeekTile = computed(() => retention.data.value ? retentionTile(retention.data.value.next_week) : null)
const week4Tile = computed(() => retention.data.value ? retentionTile(retention.data.value.week4) : null)
const liveTile = computed(() => {
  const live = retention.data.value?.live_tontines
  return live ? liveTontinesTile(live.live, live.active, live.window_days) : null
})
const cohortTable = computed(() => retention.data.value ? cohortRows(retention.data.value.cohorts) : [])
/** The greener the cell, the more came back; capped so the text stays readable in both themes. */
function cellStyle(cell: CohortCell) {
  return cell.percent === null ? undefined : { backgroundColor: `color-mix(in oklch, oklch(0.696 0.17 162.48) ${Math.round(cell.percent * 0.6)}%, transparent)` }
}
const departures = useDeletionReasonsQuery(() => ({ period_days: params.value.period_days }))
const departureRows = computed(() => departures.data.value ? deletionReasonRows(departures.data.value.by_reason) : [])

const funnelData = computed(() => (funnel.data.value ? funnelRows(funnel.data.value.steps, funnel.data.value.cohort_size) : []))
const settledShare = computed(() => health.data.value
  ? onTimeShare(health.data.value.rounds_settled_on_time, health.data.value.rounds_settled_with_default)
  : null)
const smsFailure = computed(() => messages.data.value ? failureRate(messages.data.value.sent, messages.data.value.failed) : null)

function onMetricChange(event: Event) {
  metric.value = (event.target as HTMLSelectElement).value as TimeseriesMetric
}
function onCountryChange(event: Event) {
  country.value = (event.target as HTMLSelectElement).value as '' | CountryCode
}
</script>

<template>
  <BasicPage
    title="Tableau de bord"
    description="Ce qui se passe sur la plateforme, sur la période choisie."
    sticky
  >
    <template #actions>
      <UiToggleGroup v-model="period" type="single" variant="outline" aria-label="Période">
        <UiToggleGroupItem v-for="p in PERIODS" :key="p" :value="p" :aria-label="`${p} derniers jours`">
          {{ p }} j
        </UiToggleGroupItem>
      </UiToggleGroup>
      <UiNativeSelect aria-label="Pays" :model-value="country" @change="onCountryChange">
        <UiNativeSelectOption v-for="c in COUNTRIES" :key="c.value" :value="c.value">
          {{ c.label }}
        </UiNativeSelectOption>
      </UiNativeSelect>
    </template>

    <div class="grid gap-4">
      <p v-if="overview.error.value" class="text-sm text-destructive" role="alert">
        Les indicateurs ne se chargent pas. Réessayez. Si ça dure, l'adresse de l'API est peut-être mal réglée.
        <UiButton variant="link" class="h-auto p-0 ml-1" @click="overview.refetch()">
          Réessayer
        </UiButton>
      </p>

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiTile
          label="Nouveaux utilisateurs"
          :value="overview.data.value?.new_users.current"
          :delta="overview.data.value ? computeDelta(overview.data.value.new_users.current, overview.data.value.new_users.previous) : null"
          :loading="overview.isLoading.value"
        />
        <KpiTile
          label="Groupes créés"
          :value="overview.data.value?.groups_created.current"
          :delta="overview.data.value ? computeDelta(overview.data.value.groups_created.current, overview.data.value.groups_created.previous) : null"
          :loading="overview.isLoading.value"
        />
        <KpiTile
          label="Utilisateurs actifs"
          :value="overview.data.value?.active_users.current"
          hint="Sessions ouvertes vues sur la période"
          :loading="overview.isLoading.value"
        />
        <KpiTile
          label="Groupes actifs"
          :value="overview.data.value?.active_groups.current"
          hint="Avec une activité sur la période"
          :loading="overview.isLoading.value"
        />
        <KpiTile
          label="Cycles de tontine actifs"
          :value="overview.data.value?.active_tontine_cycles.current"
          hint="En cours maintenant"
          :loading="overview.isLoading.value"
        />
        <!-- The queue it opens needs payments.read: a role without it would land on a refusal. -->
        <KpiTile
          v-if="auth.can('payments.read')"
          label="Paiements à confirmer"
          :value="overview.data.value?.pending_payments"
          hint="Ouvrir la file"
          to="/payments"
          :loading="overview.isLoading.value"
        />
      </div>

      <p v-if="retention.error.value" class="text-sm text-destructive" role="alert">
        Le retour des inscrits ne se charge pas.
        <UiButton variant="link" class="h-auto p-0 ml-1" @click="retention.refetch()">
          Réessayer
        </UiButton>
      </p>

      <div class="grid gap-4 sm:grid-cols-3">
        <KpiTile
          label="Revenus la semaine suivante"
          :value="nextWeekTile?.value"
          :hint="nextWeekTile?.hint"
          :loading="retention.isLoading.value"
        />
        <KpiTile
          label="Revenus la 4e semaine"
          :value="week4Tile?.value"
          :hint="week4Tile?.hint"
          :loading="retention.isLoading.value"
        />
        <KpiTile
          label="Tontines vivantes"
          :value="liveTile?.value"
          :hint="liveTile?.hint"
          :loading="retention.isLoading.value"
        />
      </div>

      <StatCard
        class="min-w-0"
        title="Cohortes par semaine d'inscription"
        description="Les huit dernières semaines, quelle que soit la période choisie. Part des inscrits revenus dans l'app chaque semaine (lundi à dimanche, heure de Douala)."
        :loading="retention.isLoading.value"
        :error="retention.error.value"
        @retry="retention.refetch()"
      >
        <template v-if="retention.data.value">
          <UiTable class="tabular-nums">
            <UiTableHeader>
              <UiTableRow>
                <UiTableHead scope="col" class="sticky left-0 bg-card">
                  Semaine du
                </UiTableHead>
                <UiTableHead scope="col" class="text-right">
                  Inscrits
                </UiTableHead>
                <UiTableHead v-for="w in 7" :key="w" scope="col" class="text-center min-w-14">
                  S{{ w }}
                </UiTableHead>
              </UiTableRow>
            </UiTableHeader>
            <UiTableBody>
              <UiTableRow v-for="row in cohortTable" :key="row.weekStart">
                <UiTableHead scope="row" class="sticky left-0 bg-card font-normal text-foreground">
                  {{ row.label }}
                </UiTableHead>
                <UiTableCell class="text-right">
                  {{ row.size.toLocaleString('fr-FR') }}
                </UiTableCell>
                <UiTableCell v-for="cell in row.cells" :key="cell.week" class="p-1">
                  <div
                    class="rounded px-1 py-1.5 text-center"
                    :class="cell.state === 'in_progress' ? 'outline-1 outline-dashed outline-muted-foreground/60 text-muted-foreground' : cell.state === 'untracked' ? 'italic text-muted-foreground' : ''"
                    :style="cellStyle(cell)"
                    :title="cell.title || undefined"
                  >
                    {{ cell.text }}<span v-if="cell.title" class="sr-only">, {{ cell.title }}</span>
                  </div>
                </UiTableCell>
              </UiTableRow>
            </UiTableBody>
          </UiTable>
          <p class="mt-3 text-xs text-muted-foreground">
            S1 est la semaine qui suit l'inscription. Cadre pointillé : semaine en cours, le chiffre peut encore monter. Les comptes supprimés ne sont pas comptés : leur activité part avec eux.
          </p>
          <p class="mt-1 text-xs text-muted-foreground">
            {{ trackedSinceText(retention.data.value.tracked_since ?? null) }}
          </p>
        </template>
      </StatCard>

      <div class="grid gap-4 lg:grid-cols-3">
        <StatCard
          class="lg:col-span-2"
          title="Évolution par jour"
          :loading="series.isLoading.value"
          :error="series.error.value"
          @retry="series.refetch()"
        >
          <template #action>
            <UiNativeSelect aria-label="Indicateur" :model-value="metric" @change="onMetricChange">
              <UiNativeSelectOption v-for="m in METRICS" :key="m.value" :value="m.value">
                {{ m.label }}
              </UiNativeSelectOption>
            </UiNativeSelect>
          </template>
          <LineChart
            v-if="series.data.value"
            :points="series.data.value.points"
            :label="METRICS.find(m => m.value === metric)?.label ?? ''"
          />
        </StatCard>

        <StatCard
          title="Activation"
          :description="`Inscrits des ${period} derniers jours`"
          :loading="funnel.isLoading.value"
          :error="funnel.error.value"
          @retry="funnel.refetch()"
        >
          <ul class="grid gap-3">
            <li v-for="row in funnelData" :key="row.key" class="grid gap-1">
              <div class="flex items-baseline justify-between text-sm">
                <span>{{ row.label }}</span>
                <span class="tabular-nums">{{ row.count.toLocaleString('fr-FR') }} <span class="text-muted-foreground">{{ row.percent }} %</span></span>
              </div>
              <UiProgress :model-value="row.percent" class="h-2" :aria-label="`${row.label} : ${row.percent} %`" />
            </li>
          </ul>
          <p class="mt-4 text-xs text-muted-foreground">
            Combien d'inscrits vont jusqu'à deux tours soldés dans un même cycle : le passage d'un essai à une habitude.
          </p>
        </StatCard>
      </div>

      <div class="grid gap-4 lg:grid-cols-3">
        <StatCard
          title="Santé des tours"
          :description="`${period} derniers jours`"
          :loading="health.isLoading.value"
          :error="health.error.value"
          @retry="health.refetch()"
        >
          <template v-if="health.data.value">
            <p v-if="settledShare === null" class="text-sm text-muted-foreground">
              Aucun tour clôturé sur la période.
            </p>
            <template v-else>
              <div class="text-3xl font-semibold tabular-nums">
                {{ settledShare }} %
              </div>
              <div class="text-sm text-muted-foreground">
                soldés à temps ({{ health.data.value.rounds_settled_on_time }} sur
                {{ health.data.value.rounds_settled_on_time + health.data.value.rounds_settled_with_default }})
              </div>
            </template>
            <dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 mt-4 text-sm">
              <dt>Soldés avec impayés</dt>
              <dd class="tabular-nums">
                {{ health.data.value.rounds_settled_with_default }}
              </dd>
              <dt>Tours ouverts</dt>
              <dd class="tabular-nums">
                {{ health.data.value.open_rounds }}
              </dd>
              <dt>Amendes dues</dt>
              <dd class="tabular-nums">
                {{ health.data.value.fines_due }}
              </dd>
            </dl>
          </template>
        </StatCard>

        <StatCard
          title="Argent suivi, non détenu"
          description="Tallyno ne touche jamais l'argent des groupes."
          :loading="health.isLoading.value"
          :error="health.error.value"
          @retry="health.refetch()"
        >
          <dl v-if="health.data.value" class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
            <template v-for="v in health.data.value.tracked_volume" :key="`v-${v.currency}`">
              <dt>Volume des tours ouverts</dt>
              <dd class="font-medium tabular-nums">
                {{ formatAmount(v.amount, v.currency) }}
              </dd>
            </template>
            <template v-for="d in health.data.value.active_debts" :key="`d-${d.currency}`">
              <dt>Dettes de tour actives ({{ d.count }})</dt>
              <dd class="font-medium tabular-nums">
                {{ formatAmount(d.amount, d.currency) }}
              </dd>
            </template>
            <template v-if="!health.data.value.tracked_volume.length && !health.data.value.active_debts.length">
              <dt class="col-span-2 text-muted-foreground">
                Aucun tour ouvert ni dette active.
              </dt>
            </template>
          </dl>
        </StatCard>

        <StatCard
          title="Messages"
          :description="`SMS sur ${period} jours`"
          :loading="messages.isLoading.value"
          :error="messages.error.value"
          @retry="messages.refetch()"
        >
          <dl v-if="messages.data.value" class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
            <dt>Envoyés</dt>
            <dd class="font-medium tabular-nums">
              {{ messages.data.value.sent.toLocaleString('fr-FR') }}
            </dd>
            <dt>Segments facturés</dt>
            <dd class="tabular-nums">
              {{ messages.data.value.segments.toLocaleString('fr-FR') }}
            </dd>
            <dt>Échecs</dt>
            <dd class="tabular-nums">
              {{ messages.data.value.failed }}
              <span v-if="smsFailure !== null" class="text-muted-foreground">({{ smsFailure }} %)</span>
            </dd>
            <dt>En attente</dt>
            <dd class="tabular-nums">
              {{ messages.data.value.pending }}
            </dd>
          </dl>
          <p class="mt-4 text-xs text-muted-foreground">
            Le coût en XAF n'est pas suivi côté API.
          </p>
        </StatCard>
      </div>

      <StatCard
        title="Bilan de l'année"
        :description="recap.data.value ? `Notification « Ton année ${recap.data.value.year} » du 31 décembre à 18h` : undefined"
        :loading="recap.isLoading.value"
        :error="recap.error.value"
        @retry="recap.refetch()"
      >
        <dl v-if="recap.data.value" class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
          <dt>Membres prévenus</dt>
          <dd class="tabular-nums font-medium">
            {{ recap.data.value.told.toLocaleString('fr-FR') }}
          </dd>
          <dt>Ouvertes dans l'app</dt>
          <dd class="tabular-nums font-medium">
            {{ recap.data.value.opened.toLocaleString('fr-FR') }}
            <span v-if="recap.data.value.told > 0" class="text-muted-foreground">
              • {{ Math.round((recap.data.value.opened * 100) / recap.data.value.told) }} %
            </span>
          </dd>
          <dt>{{ new Date(recap.data.value.sends_at) > new Date() ? 'Envoi prévu' : 'Envoyée le' }}</dt>
          <dd class="tabular-nums text-muted-foreground">
            {{ formatDateTime(recap.data.value.sends_at) }}
          </dd>
        </dl>
      </StatCard>

      <StatCard
        title="Départs"
        :description="`Comptes supprimés sur ${period} jours, et pourquoi`"
        :loading="departures.isLoading.value"
        :error="departures.error.value"
        @retry="departures.refetch()"
      >
        <template v-if="departures.data.value">
          <p class="mb-3 text-sm">
            <span class="text-2xl font-semibold tabular-nums">{{ departures.data.value.deleted_accounts }}</span>
            {{ departures.data.value.deleted_accounts >= 2 ? 'comptes supprimés' : 'compte supprimé' }}, {{ departures.data.value.answered }} avec une raison
          </p>
          <ul v-if="departures.data.value.answered" class="grid gap-2 text-sm">
            <li v-for="row in departureRows" :key="row.reason" class="grid gap-1">
              <div class="flex justify-between gap-4">
                <span>{{ row.label }}</span>
                <span class="tabular-nums text-muted-foreground">{{ row.count }} • {{ row.share }} %</span>
              </div>
              <UiProgress :model-value="row.share" class="h-1.5" :aria-label="`${row.label} : ${row.share} %`" />
            </li>
          </ul>
          <p v-else class="text-sm text-muted-foreground">
            Personne n'a donné de raison sur la période.
          </p>
        </template>
      </StatCard>

      <StatCard
        title="Revenus Pass"
        :description="`${period} derniers jours`"
        :loading="overview.isLoading.value"
        :error="overview.error.value"
        @retry="overview.refetch()"
      >
        <template v-if="overview.data.value">
          <p v-if="!overview.data.value.pricing_enforced" class="mb-3 text-sm text-muted-foreground">
            Tarification désactivée sur la plateforme (FEATURE_PRICING). Les montants ci-dessous viennent de paiements manuels éventuels, datés de leur dernière mise à jour.
          </p>
          <ul v-if="overview.data.value.revenue.length" class="grid gap-1 text-sm">
            <li v-for="r in overview.data.value.revenue" :key="r.currency" class="flex justify-between">
              <span>{{ count(r.count ?? 0, 'paiement') }}</span>
              <span class="font-medium tabular-nums">{{ formatAmount(r.amount, r.currency) }}</span>
            </li>
          </ul>
          <p v-else class="text-sm text-muted-foreground">
            Aucun paiement réussi sur la période.
          </p>
        </template>
      </StatCard>
    </div>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: dashboard.read
</route>
