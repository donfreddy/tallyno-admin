<script setup lang="ts">
import type { AppPlatform, PlatformInfo } from '@/services/api/platform.api'

import { count } from '@/utils/format'

import { blockedAccounts, defaultCandidate, impactSentence, parseVersion, PLATFORM_LABELS } from '../utils/versions'

const props = defineProps<{
  installed: NonNullable<PlatformInfo['installed_versions']>
  policy: PlatformInfo['app_versions']
}>()

const rows = computed(() => props.installed.rows)
const total = computed(() => rows.value.reduce((n, r) => n + r.accounts, 0))

const latestOf = (p: AppPlatform) => props.policy?.[p === 'ANDROID' ? 'android' : 'ios'].latest ?? null

const platform = ref<AppPlatform>('ANDROID')
const candidate = ref(defaultCandidate(rows.value, platform.value, latestOf(platform.value)))
watch(platform, (p) => {
  candidate.value = defaultCandidate(rows.value, p, latestOf(p))
})

const sentence = computed(() => {
  if (!candidate.value.trim()) {
    return null
  }
  const blocked = blockedAccounts(rows.value, platform.value, candidate.value)
  return blocked ? impactSentence(platform.value, candidate.value, blocked) : null
})
const candidateInvalid = computed(() => candidate.value.trim() !== '' && !parseVersion(candidate.value))

function label(row: { platform: AppPlatform | null, version: string | null }) {
  return row.platform && row.version ? `${PLATFORM_LABELS[row.platform]} ${row.version}` : 'Inconnue'
}
function select(event: Event) {
  return (event.target as HTMLSelectElement).value as AppPlatform
}
</script>

<template>
  <UiCard class="md:col-span-2">
    <UiCardHeader>
      <UiCardTitle class="text-base">
        Versions installées
      </UiCardTitle>
      <UiCardDescription>
        Comptes actifs sur {{ installed.window_days }} jours, selon l'appareil utilisé en dernier. « Inconnue » : une version trop ancienne pour l'indiquer.
      </UiCardDescription>
    </UiCardHeader>
    <UiCardContent class="grid gap-4">
      <p v-if="!rows.length" class="text-sm text-muted-foreground">
        Aucun compte actif sur la période.
      </p>
      <dl v-else class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
        <template v-for="row in rows" :key="`${row.platform}:${row.version}`">
          <dt :class="row.platform ? 'font-mono' : 'text-muted-foreground'">
            {{ label(row) }}
          </dt>
          <dd class="text-right tabular-nums">
            {{ count(row.accounts, 'compte') }}
          </dd>
        </template>
        <div class="col-span-2 border-t" role="presentation" />
        <dt class="font-medium">
          Total
        </dt>
        <dd class="text-right font-medium tabular-nums">
          {{ count(total, 'compte') }}
        </dd>
      </dl>

      <div v-if="rows.length" class="grid gap-2">
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <span>Si la version minimale</span>
          <UiNativeSelect aria-label="Plateforme" :model-value="platform" @change="platform = select($event)">
            <UiNativeSelectOption value="ANDROID">
              Android
            </UiNativeSelectOption>
            <UiNativeSelectOption value="IOS">
              iOS
            </UiNativeSelectOption>
          </UiNativeSelect>
          <span>passait à</span>
          <UiInput v-model="candidate" aria-label="Version minimale envisagée" placeholder="1.9.0" inputmode="decimal" class="w-28 font-mono" />
        </div>
        <p v-if="candidateInvalid" class="text-xs text-destructive" role="alert">
          Format attendu : 1.9.0
        </p>
        <p v-else-if="sentence" class="text-sm font-medium">
          {{ sentence }}
        </p>
      </div>
    </UiCardContent>
  </UiCard>
</template>
