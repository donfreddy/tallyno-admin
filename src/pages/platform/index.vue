<script setup lang="ts">
import { BasicPage } from '@/components/global-layout'
import { usePlatformQuery } from '@/services/api/platform.api'
import { formatAmount, formatDate } from '@/utils/format'
import { loadErrorText, PAGE_NOT_FOUND } from '@/utils/load-error'

import InstalledVersionsCard from './components/installed-versions-card.vue'
import { tierLabel, tontineCapLabel } from './utils/pass-grid'

const { data, isLoading, error } = usePlatformQuery()

const errorText = computed(() => {
  const e = error.value
  return loadErrorText(e, PAGE_NOT_FOUND)
})
</script>

<template>
  <BasicPage
    title="Plateforme"
    description="Réglages en vigueur sur l'API, en lecture seule. Ils se changent côté serveur, pas ici."
    sticky
  >
    <p v-if="isLoading" class="text-muted-foreground">
      Chargement...
    </p>
    <p v-else-if="errorText" class="text-destructive" role="alert">
      {{ errorText }}
    </p>

    <div v-else-if="data" class="grid gap-4 md:grid-cols-2">
      <UiCard>
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Fonctionnement
          </UiCardTitle>
        </UiCardHeader>
        <UiCardContent>
          <dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
            <dt>Environnement</dt>
            <dd class="font-medium">
              {{ data.environment }}
            </dd>
            <dt>Tarification appliquée</dt>
            <dd>
              <UiBadge :variant="data.pricing_enforced ? 'default' : 'secondary'">
                {{ data.pricing_enforced ? 'Activée' : 'Désactivée' }}
              </UiBadge>
            </dd>
            <dt>Fournisseur de paiement</dt>
            <dd class="font-mono">
              {{ data.payment_provider }}
            </dd>
            <dt>Durée d'une session admin</dt>
            <dd class="tabular-nums">
              {{ data.admin_session_ttl_hours }} h
            </dd>
            <template v-if="data.api_version">
              <dt>Version de l'API</dt>
              <dd class="font-mono">
                {{ data.api_version }}
              </dd>
            </template>
          </dl>
        </UiCardContent>
      </UiCard>

      <UiCard v-if="data.switches">
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Messages
          </UiCardTitle>
          <UiCardDescription>Canaux allumés sur l'API. Ils se changent dans ses variables d'environnement.</UiCardDescription>
        </UiCardHeader>
        <UiCardContent>
          <dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
            <dt>SMS (invitations, rappels)</dt>
            <dd class="flex items-center gap-2">
              <span v-if="data.switches.sms.enabled" class="font-mono text-muted-foreground">{{ data.switches.sms.provider }}</span>
              <UiBadge :variant="data.switches.sms.enabled ? 'default' : 'secondary'">
                {{ data.switches.sms.enabled ? 'Activé' : 'Désactivé' }}
              </UiBadge>
            </dd>
            <dt>WhatsApp</dt>
            <dd>
              <UiBadge :variant="data.switches.whatsapp.enabled ? 'default' : 'secondary'">
                {{ data.switches.whatsapp.enabled ? 'Activé' : 'Désactivé' }}
              </UiBadge>
            </dd>
            <dt>Codes de vérification relayés par mail</dt>
            <dd>
              <UiBadge :variant="data.switches.phone_relay.enabled ? 'destructive' : 'secondary'">
                {{ data.switches.phone_relay.enabled ? 'Activé' : 'Désactivé' }}
              </UiBadge>
            </dd>
          </dl>
          <p v-if="data.switches.phone_relay.enabled" class="mt-3 text-sm text-muted-foreground">
            Les codes de connexion arrivent par mail à l'équipe, qui les envoie à la main. Solution temporaire, à couper quand les SMS Firebase remarchent.
          </p>
        </UiCardContent>
      </UiCard>

      <UiCard v-if="data.app_versions">
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Version de l'application
          </UiCardTitle>
          <UiCardDescription>Sous la version minimale, l'app demande une mise à jour. Réglée par l'API.</UiCardDescription>
        </UiCardHeader>
        <UiCardContent>
          <dl class="grid grid-cols-[1fr_auto_auto] gap-x-6 gap-y-2 text-sm">
            <dt class="text-muted-foreground" />
            <dd class="text-muted-foreground">
              Minimale
            </dd>
            <dd class="text-muted-foreground">
              Dernière
            </dd>
            <template v-for="(label, key) in { android: 'Android', ios: 'iOS' }" :key="key">
              <dt>{{ label }}</dt>
              <dd class="font-mono">
                {{ data.app_versions[key].min ?? 'aucune' }}
              </dd>
              <dd class="font-mono">
                {{ data.app_versions[key].latest ?? 'aucune' }}
              </dd>
            </template>
          </dl>
        </UiCardContent>
      </UiCard>

      <InstalledVersionsCard v-if="data.installed_versions" :installed="data.installed_versions" :policy="data.app_versions" />

      <UiCard>
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Pass du cycle
          </UiCardTitle>
        </UiCardHeader>
        <UiCardContent>
          <dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
            <dt>Essai du premier cycle</dt>
            <dd class="tabular-nums">
              {{ data.trial_days }} jours
            </dd>
            <template v-for="(tier, i) in data.pass.tiers ?? []" :key="i">
              <dt>{{ tierLabel(data.pass.tiers!, i) }}</dt>
              <dd class="tabular-nums">
                {{ formatAmount(tier.price) }} • {{ tier.messages }} messages
              </dd>
            </template>
            <dt>Fin de l'offre Fondateurs</dt>
            <dd class="tabular-nums">
              {{ data.pass.founders_until ? formatDate(data.pass.founders_until) : 'aucune date' }}
            </dd>
            <dt>Tontines en cours par organisateur</dt>
            <dd class="tabular-nums">
              {{ tontineCapLabel(data.free_max_tontine_or_collect, data.free_tontine_cap) }}
            </dd>
          </dl>
        </UiCardContent>
      </UiCard>
    </div>
  </BasicPage>
</template>

<route lang="yaml">
meta:
  requires: platform.read
</route>
