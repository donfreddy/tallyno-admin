<script setup lang="ts">
import { BasicPage } from '@/components/global-layout'
import { ApiError } from '@/services/api-client'
import { usePlatformQuery } from '@/services/api/platform.api'
import { formatAmount } from '@/utils/format'

const { data, isLoading, error } = usePlatformQuery()

const errorText = computed(() => {
  const e = error.value
  return !e ? null : e instanceof ApiError && e.status === 404 ? 'Le serveur ne propose pas encore cette page.' : e instanceof ApiError ? e.message : 'Chargement impossible.'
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

      <UiCard>
        <UiCardHeader>
          <UiCardTitle class="text-base">
            Pass Tontine
          </UiCardTitle>
        </UiCardHeader>
        <UiCardContent>
          <dl class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-sm">
            <dt>Essai du premier cycle</dt>
            <dd class="tabular-nums">
              {{ data.trial_days }} jours
            </dd>
            <dt>Taux sur les cagnottes</dt>
            <dd class="tabular-nums">
              {{ (data.pass.rate_permille / 10).toLocaleString('fr-FR') }} %
            </dd>
            <dt>Prix minimum</dt>
            <dd class="tabular-nums">
              {{ formatAmount(data.pass.floor) }}
            </dd>
            <dt>Prix maximum</dt>
            <dd class="tabular-nums">
              {{ formatAmount(data.pass.cap) }}
            </dd>
            <dt>Arrondi au</dt>
            <dd class="tabular-nums">
              {{ formatAmount(data.pass.step) }} supérieur
            </dd>
            <dt>Tontines gratuites par organisateur</dt>
            <dd class="tabular-nums">
              {{ data.free_max_tontine_or_collect }}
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
